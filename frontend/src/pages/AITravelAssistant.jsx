import { ArrowRight, Compass, Plus, Send, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import DeviceModelControl from '../components/chat/DeviceModelControl.jsx';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useTripState } from '../context/tripState.js';
import { useAuth } from '../context/authState.js';
import { useChat } from '../hooks/useChat.js';
import { useRemote } from '../hooks/useRemote.js';
import { useTrips } from '../hooks/useTrips.js';
import { chatService } from '../services/chatService.js';
import { api } from '../services/api.js';
import { tripService } from '../services/tripService.js';
import { editablePlan } from '../utils/editablePlan.js';

const examples = {
  trip: ["Today's itinerary", "I spent 500 on lunch", "Replan for rain", "Show me the weather forecast"],
  general: ['Plan a Goa trip from Bengaluru for 3 travellers with ₹25,000', 'Find a destination under ₹5,000 per day', 'What should I see in Kyoto?'],
};

const noHistory = async () => [];

function AssistantSession({ tripId, initial, guest }) {
  const chat = useChat(initial, guest);
  const trips = useTrips(!guest);
  const { refreshTrips } = useTripState();
  const [selectedTrip, setSelectedTrip] = useState(tripId ?? '');
  const [historyRevision, setHistoryRevision] = useState(0);
  const history = useRemote(historyRevision, guest ? noHistory : chatService.list);
  const [params] = useSearchParams();
  const [draft, setDraft] = useState(params.get('action') === 'replan' ? 'Replan remaining activities for rain' : '');
  const [action, setAction] = useState({ busy: false, error: '', message: '' });
  const lastCompositionEndAt = useRef(null);
  const currentTripId = chat.conversation ? chat.conversation.tripId || '' : selectedTrip;
  const currentTrip = trips.data?.find((trip) => trip._id === currentTripId);
  const latest = chat.conversation?.messages.at(-1);
  const messages = useRef(null);
  useEffect(() => {
    if (messages.current) messages.current.scrollTop = messages.current.scrollHeight;
  }, [latest, chat.busy]);

  async function send(text) {
    const message = text.trim();
    if (!message || chat.busy || action.busy) return;
    setDraft('');
    setAction({ busy: false, error: '', message: '' });
    const saved = await chat.send(message, currentTripId);
    if (saved) setHistoryRevision((value) => value + 1);
    else setDraft(message);
  }

  function handleComposerKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (lastCompositionEndAt.current !== null && Math.abs(event.timeStamp - lastCompositionEndAt.current) < 50) return;
    event.currentTarget.form?.requestSubmit();
  }

  async function apply(proposal) {
    setAction({ busy: true, error: '', message: '' });
    try {
      if (proposal.type === 'replan') {
        await api.post('/agent/conversations/' + chat.conversation._id + '/replan', { messageId: latest._id });
      } else if (proposal.type === 'expense') {
        await api.post('/trips/' + currentTripId + '/expenses', proposal.entry);
      } else if (proposal.type === 'dates') {
        await tripService.update(currentTripId, { startDate: proposal.startDate, endDate: proposal.endDate, expectedRevision: proposal.expectedRevision });
      } else if (proposal.type === 'activity') {
        const plan = await tripService.itinerary(currentTripId);
        const change = editablePlan(plan);
        if (change.expectedVersion !== proposal.expectedVersion) throw new Error('The itinerary changed. Ask again to review a new proposal.');
        const day = change.days[proposal.day - 1];
        const activity = day?.activities.find((item) => item.slot.toLowerCase() === proposal.slot);
        if (!activity) throw new Error('That activity slot is unavailable in the current itinerary.');
        activity.title = proposal.title;
        activity.detail = 'Check opening hours and transport before setting out.';
        await tripService.editItinerary(plan._id, change);
      }
      refreshTrips();
      setAction({ busy: false, error: '', message: proposal.type === 'replan' ? 'Your remaining itinerary has been updated.' : proposal.type === 'expense' ? 'Expense recorded. Open your trip to review or edit it.' : proposal.type === 'dates' ? 'Trip dates updated. Open the trip to generate a new itinerary.' : 'Activity updated in your saved itinerary.' });
    } catch (error) {
      setAction({ busy: false, error: error.message, message: '' });
    }
  }

  async function remove() {
    const id = chat.conversation?._id;
    if (!id) return;
    setAction({ busy: true, error: '', message: '' });
    try {
      await chatService.remove(id);
      chat.reset();
      setHistoryRevision((value) => value + 1);
      setAction({ busy: false, error: '', message: 'Conversation removed.' });
    } catch (error) {
      setAction({ busy: false, error: error.message, message: '' });
    }
  }

  function startNew() {
    chat.reset();
    setDraft('');
    setAction({ busy: false, error: '', message: '' });
  }

  return <div className="assistant-layout">
    <aside className="panel chat-sidebar">
      <button type="button" className="button secondary" disabled={chat.busy || action.busy} onClick={startNew}><Plus size={18} aria-hidden="true" />New conversation</button>
      {guest ? <p className="source-note">Guest chats close when you leave this page. Sign in to keep a conversation or attach a trip.</p> : <>
      <h2>Recent chats</h2>
      {history.loading && <Loading>Loading history…</Loading>}
      <ErrorNotice message={history.error} />
      {!history.loading && !history.error && !history.data?.length && <p className="source-note">Your saved conversations appear here.</p>}
      <nav aria-label="Conversation history">{history.data?.map((item) =>
        <Link key={item._id} className={chat.conversation?._id === item._id ? 'active' : ''} aria-current={chat.conversation?._id === item._id ? 'page' : undefined} to={'/assistant?' + new URLSearchParams({ conversation: item._id })}>{item.title}</Link>
      )}</nav>
      </>}
    </aside>
    <div className="panel chat-panel">
      <div className="chat-toolbar">
        <div className="brand-chat"><div><strong>{currentTrip ? currentTrip.destination : 'General planning'}</strong><span>{currentTrip ? 'Trip conversation' : 'Destination research and new trips'}</span></div></div>
        {guest ? <span className="pill">Guest chat</span> : chat.conversation
          ? <details className="chat-remove"><summary className="icon-button" aria-label="Conversation actions"><Trash2 size={17} aria-hidden="true" /></summary><button className="button danger small" type="button" disabled={chat.busy || action.busy} onClick={remove}>Delete conversation</button></details>
          : <label className="chat-trip-label"><span>Trip context</span>
            <select value={selectedTrip} disabled={chat.busy} onChange={(event) => setSelectedTrip(event.target.value)}>
              <option value="">General planning</option>
              {trips.data?.map((trip) => <option key={trip._id} value={trip._id}>{trip.destination}</option>)}
            </select>
          </label>}
      </div>
      <DeviceModelControl chat={chat} guest={guest} />
      <div ref={messages} className="chat-messages" aria-live="polite" aria-busy={chat.busy}>
        {!chat.conversation?.messages.length && !chat.pendingMessage && <EmptyState icon={Compass} title="What are you planning?">
          <p>Ask about places, weather or costs, or tell me what kind of trip you have in mind.</p>
          <div className="chat-suggestions">{examples[currentTripId ? 'trip' : 'general'].map((example) =>
            <button className="chip" key={example} type="button" disabled={chat.busy} onClick={() => send(example)}>{example}</button>)}</div>
        </EmptyState>}
        {chat.conversation?.messages.map((message) => <div key={message._id} className={'chat-message ' + message.role}>
          <span className="message-by">{message.role === 'assistant' ? 'TripPilot' : 'You'}{message.source && <span className="pill">{message.source}</span>}</span>
          <p>{message.content}</p>
          {message.proposal?.type === 'replan' && <ul className="simple-list">
            {message.proposal.changes.map(change => <li key={change.date + change.slot}>
              <strong>{change.date} · {change.slot}</strong><br />{change.previous} → {change.title}
            </li>)}
          </ul>}
          {message.sourceUrl && <a className="inline-link" href={message.sourceUrl} target="_blank" rel="noreferrer">
            {message.sourceUrl.startsWith('https://www.google.com/maps/') ? 'Open Google Maps' : message.sourceUrl.startsWith('https://creativecommons.org/') ? 'Weather data license · CC BY 4.0' : 'Read the source'}
          </a>}
        </div>)}
        {chat.pendingMessage && <div className="chat-message user"><span className="message-by">You</span><p>{chat.pendingMessage}</p></div>}
        {chat.busy && <Loading>Working on your request…</Loading>}
      </div>
      {latest?.proposal?.type === 'tripDraft' && <div className="chat-proposal">
        <Link className="button light small" to={'/plan?' + new URLSearchParams(latest.proposal.fields)}>Review trip draft<ArrowRight size={15} aria-hidden="true" /></Link>
      </div>}
      {latest?.proposal && latest.proposal.type !== 'tripDraft' && currentTripId && <div className="chat-proposal">
        <button type="button" className="button light small" disabled={chat.busy || action.busy || Boolean(action.message)} onClick={() => apply(latest.proposal)}>{latest.proposal.type === 'replan' ? 'Apply remaining changes' : latest.proposal.type === 'expense' ? 'Confirm expense' : latest.proposal.type === 'dates' ? 'Apply new dates' : 'Apply activity change'}<ArrowRight size={15} aria-hidden="true" /></button>
        <Link className="text-link" to={'/trips/' + currentTripId}>Open trip</Link>
      </div>}
      {action.message && <p className="notice" role="status">{action.message}</p>}
      <ErrorNotice message={chat.error || action.error} />
      <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); send(draft); }}>
        <label className="visually-hidden" htmlFor="chat-message">Message the travel assistant</label>
        <textarea id="chat-message" rows={2} value={draft} maxLength={1600} enterKeyHint="send" onCompositionEnd={(event) => { lastCompositionEndAt.current = event.timeStamp; }} onKeyDown={handleComposerKeyDown} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about a destination or tell me what to change…" />
        <button className="button" type="submit" disabled={chat.busy || action.busy || !draft.trim()}><Send size={17} aria-hidden="true" />Send</button>
      </form>
      <span className="chat-hint">Press Enter to send · Shift+Enter for a new line</span>
    </div>
  </div>;
}

function AssistantPage({ conversationId, tripId, guest }) {
  const load = useCallback((signal) => conversationId ? chatService.read(conversationId, signal) : Promise.resolve(null), [conversationId]);
  const { data, error, loading } = useRemote(conversationId ?? 'new', load);

  return <section className="shell page">
    <div className="page-heading"><h1>Travel assistant</h1><p>{guest ? 'Ask a question or start a trip draft. This guest chat closes when you leave.' : 'Start a plan in conversation or choose a saved trip to discuss changes.'}</p></div>
    {loading && <Loading>Opening the assistant…</Loading>}
    <ErrorNotice message={error} />
    {error && <Link className="text-link" to="/assistant">Start a conversation</Link>}
    {!error && !loading && <AssistantSession initial={data} tripId={tripId} guest={guest} />}
  </section>;
}

export default function AITravelAssistant() {
  const [params] = useSearchParams();
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <AssistantPage key="guest" guest />;
  const tripId = params.get('trip');
  const conversationId = params.get('conversation');
  return <AssistantPage key={conversationId ?? tripId ?? 'new'} conversationId={conversationId} tripId={tripId} />;
}
