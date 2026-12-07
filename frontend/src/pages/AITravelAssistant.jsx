import { Compass, MessageCircle, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorNotice, Loading } from '../components/common/Feedback.jsx';
import { useTripState } from '../context/tripState.js';
import { useChat } from '../hooks/useChat.js';
import { useRemote } from '../hooks/useRemote.js';
import { useTrips } from '../hooks/useTrips.js';
import { chatService } from '../services/chatService.js';
import { tripService } from '../services/tripService.js';
import { editablePlan } from '../utils/editablePlan.js';

const examples = {
  trip: ['How can I lower the cost of this trip?', 'Show me the weather forecast', 'Suggest nearby attractions'],
  general: ['Plan a Goa trip from Bengaluru for 3 travellers with ₹25,000', 'Find a destination under ₹5,000 per day', 'What should I see in Kyoto?'],
};

function AssistantSession({ tripId, initial }) {
  const chat = useChat(initial);
  const trips = useTrips();
  const { refreshTrips } = useTripState();
  const [selectedTrip, setSelectedTrip] = useState(tripId ?? '');
  const [historyRevision, setHistoryRevision] = useState(0);
  const history = useRemote(historyRevision, chatService.list);
  const [draft, setDraft] = useState('');
  const [action, setAction] = useState({ busy: false, error: '', message: '' });
  const currentTripId = chat.conversation ? chat.conversation.tripId || '' : selectedTrip;
  const currentTrip = trips.data?.find((trip) => trip._id === currentTripId);
  const latest = chat.conversation?.messages.at(-1);

  async function send(text) {
    const message = text.trim();
    if (!message || chat.busy) return;
    setDraft('');
    setAction({ busy: false, error: '', message: '' });
    const saved = await chat.send(message, currentTripId);
    if (saved) setHistoryRevision((value) => value + 1);
    else setDraft(message);
  }

  async function apply(proposal) {
    setAction({ busy: true, error: '', message: '' });
    try {
      if (proposal.type === 'dates') {
        await tripService.update(currentTripId, { startDate: proposal.startDate, endDate: proposal.endDate });
      } else if (proposal.type === 'activity') {
        const plan = await tripService.itinerary(currentTripId);
        const change = editablePlan(plan);
        const day = change.days[proposal.day - 1];
        const activity = day?.activities.find((item) => item.slot.toLowerCase() === proposal.slot);
        if (!activity) throw new Error('That activity slot is unavailable in the current itinerary.');
        activity.title = proposal.title;
        activity.detail = 'Check opening hours and transport before setting out.';
        await tripService.editItinerary(plan._id, change);
      }
      refreshTrips();
      setAction({ busy: false, error: '', message: proposal.type === 'dates' ? 'Trip dates updated. Open the trip to generate a new itinerary.' : 'Activity updated in your saved itinerary.' });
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
      <h2>Recent chats</h2>
      {history.loading && <Loading>Loading history…</Loading>}
      <ErrorNotice message={history.error} />
      {!history.loading && !history.error && !history.data?.length && <p className="source-note">Your saved conversations appear here.</p>}
      <nav aria-label="Conversation history">{history.data?.map((item) =>
        <Link key={item._id} className={chat.conversation?._id === item._id ? 'active' : ''} to={'/assistant?' + new URLSearchParams({ conversation: item._id })}>{item.title}</Link>
      )}</nav>
    </aside>
    <div className="panel chat-panel">
      <div className="chat-toolbar">
        <div className="brand-chat"><span className="tile-icon"><Sparkles size={22} aria-hidden="true" /></span><div><strong>TripPilot assistant</strong><span>{currentTrip ? 'Planning for ' + currentTrip.destination : 'Trip questions and ideas'}</span></div></div>
        {chat.conversation
          ? <details className="chat-remove"><summary className="icon-button" aria-label="Conversation actions"><Trash2 size={17} aria-hidden="true" /></summary><button className="button danger small" type="button" disabled={chat.busy || action.busy} onClick={remove}>Delete conversation</button></details>
          : <label className="chat-trip-label"><span>Trip context</span>
            <select value={selectedTrip} disabled={chat.busy} onChange={(event) => setSelectedTrip(event.target.value)}>
              <option value="">General planning</option>
              {trips.data?.map((trip) => <option key={trip._id} value={trip._id}>{trip.destination}</option>)}
            </select>
          </label>}
      </div>
      <div className="chat-messages" aria-live="polite" aria-busy={chat.busy}>
        {!chat.conversation?.messages.length && !chat.pendingMessage && <EmptyState icon={Compass} title="What are you planning?">
          <p>Ask for ideas or attach a saved trip to discuss its budget, places, weather, or itinerary.</p>
          <div className="chat-suggestions">{examples[currentTripId ? 'trip' : 'general'].map((example) =>
            <button className="chip" key={example} type="button" disabled={chat.busy} onClick={() => send(example)}>{example}</button>)}</div>
        </EmptyState>}
        {chat.conversation?.messages.map((message) => <div key={message._id} className={'chat-message ' + message.role}>
          <span className="message-by">{message.role === 'assistant' ? 'TripPilot' : 'You'}{message.source && <span className="pill">{message.source}</span>}</span>
          <p>{message.content}</p>
        </div>)}
        {chat.pendingMessage && <div className="chat-message user"><span className="message-by">You</span><p>{chat.pendingMessage}</p></div>}
        {chat.busy && <Loading>Working on your request…</Loading>}
      </div>
      {latest?.proposal?.type === 'tripDraft' && <div className="chat-proposal">
        <Link className="button secondary small" to={'/plan?' + new URLSearchParams(latest.proposal.fields)}>Review trip draft</Link>
      </div>}
      {latest?.proposal && latest.proposal.type !== 'tripDraft' && currentTripId && <div className="chat-proposal">
        <button type="button" className="button secondary small" disabled={chat.busy || action.busy || Boolean(action.message)} onClick={() => apply(latest.proposal)}>Apply {latest.proposal.type === 'dates' ? 'new dates' : 'activity change'}</button>
        <Link className="text-link" to={'/trips/' + currentTripId}>Open trip</Link>
      </div>}
      {action.message && <p className="notice" role="status">{action.message}</p>}
      <ErrorNotice message={chat.error || action.error} />
      <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); send(draft); }}>
        <label className="sr-only" htmlFor="chat-message">Message the travel assistant</label>
        <textarea id="chat-message" rows={2} value={draft} maxLength={1600} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about a destination or tell me what to change…" />
        <button className="button" type="submit" disabled={chat.busy || action.busy || !draft.trim()}><Send size={17} aria-hidden="true" />Send</button>
      </form>
    </div>
  </div>;
}

function AssistantPage({ conversationId, tripId }) {
  const load = useCallback((signal) => conversationId ? chatService.read(conversationId, signal) : Promise.resolve(null), [conversationId]);
  const { data, error, loading } = useRemote(conversationId ?? 'new', load);

  return <section className="shell page">
    <div className="page-heading"><span className="eyebrow"><MessageCircle size={16} aria-hidden="true" /> Personal travel agent</span><h1>Travel assistant</h1><p>Plan in conversation, ask about a destination, or revise a saved trip.</p></div>
    {loading && <Loading>Opening the assistant…</Loading>}
    <ErrorNotice message={error} />
    {error && <Link className="text-link" to="/assistant">Start a conversation</Link>}
    {!error && !loading && <AssistantSession initial={data} tripId={tripId} />}
  </section>;
}

export default function AITravelAssistant() {
  const [params] = useSearchParams();
  const tripId = params.get('trip');
  const conversationId = params.get('conversation');
  return <AssistantPage key={conversationId ?? tripId ?? 'new'} conversationId={conversationId} tripId={tripId} />;
}
