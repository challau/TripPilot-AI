import { ArrowUpRight, ChevronDown, Maximize2, Minus, Plus, Send, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useMatch } from 'react-router-dom';
import { useAuth } from '../../context/authState.js';
import { useChat } from '../../hooks/useChat.js';
import { modelStatus, subscribeModel } from '../../services/deviceModel.js';
import DeviceModelControl from './DeviceModelControl.jsx';
import './TravelCompanion.css';

const hiddenKey = 'trippilot:companion-hidden';
const suggestions = ['Plan a trip to Goa for 3 days', 'What should I see in Kyoto?', 'Find destinations under ₹5,000 per day'];
const tripSuggestions = ['How much will this trip cost?', 'Show me the weather', 'Find nearby attractions'];
const moves = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] };

function isHidden() {
  try {
    return localStorage.getItem(hiddenKey) === 'yes';
  } catch {
    return false;
  }
}

function Pilot() {
  return <svg className="pilot-toy" viewBox="0 0 100 104" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="pilot-shell" cx=".35" cy=".23" r=".8">
        <stop stopColor="#fff" /><stop offset=".57" stopColor="#f5f9ff" /><stop offset=".89" stopColor="#c1d0e1" /><stop offset="1" stopColor="#8796b2" />
      </radialGradient>
      <linearGradient id="pilot-cap" x2=".3" y2="1">
        <stop stopColor="#455875" /><stop offset="1" stopColor="#16223a" />
      </linearGradient>
      <radialGradient id="pilot-visor" cx=".38" cy="0" r="1">
        <stop stopColor="#395272" /><stop offset=".7" stopColor="#101d34" /><stop offset="1" stopColor="#050e20" />
      </radialGradient>
      <linearGradient id="pilot-red" x2=".2" y2="1">
        <stop stopColor="#ff95a0" /><stop offset=".47" stopColor="#ff3c60" /><stop offset="1" stopColor="#c81641" />
      </linearGradient>
    </defs>
    <path d="M34 68C15 68 8 86 18 88q8 2 18-12m31-8q14 1 18-13c5-12 15-4 10 6q-8 18-27 17" stroke="#8c9eb6" strokeWidth="2" fill="url(#pilot-shell)" />
    <ellipse cx="50" cy="81" rx="20" ry="19" fill="url(#pilot-shell)" />
    <path d="M39 76q12 5 25 0m-27-2-9 15 7-1 4 5 6-16" stroke="#b82044" strokeWidth="1.5" fill="url(#pilot-red)" />
    <path d="M31 69q17 6 37-1l-2 9q-15 6-33 0Z" fill="url(#pilot-red)" />
    <g transform="rotate(-6 50 47)">
      <rect x="12" y="16" width="76" height="59" rx="29" fill="url(#pilot-shell)" stroke="#fff" strokeWidth="1.5" />
      <path d="M10 46C10 5 88 4 90 44" stroke="#233651" strokeWidth="4" />
      <rect x="4" y="38" width="13" height="24" rx="6.5" fill="url(#pilot-red)" stroke="#fff" strokeWidth="1.5" />
      <rect x="83" y="38" width="13" height="24" rx="6.5" fill="url(#pilot-red)" stroke="#fff" strokeWidth="1.5" />
      <rect x="20" y="30" width="60" height="36" rx="18" fill="url(#pilot-visor)" />
      <path d="M26 46q4-12 22-11" stroke="#6986a2" strokeWidth="2" strokeLinecap="round" />
      <path d="M37 44v6m25-6v6" stroke="#8af2ff" strokeWidth="6" strokeLinecap="round" />
      <path d="M45 55q5 6 10 0" stroke="#a2f6ff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M10 56q1 13 21 12" stroke="#243351" strokeWidth="3" />
      <rect x="26" y="64" width="12" height="7" rx="3.5" fill="#2a3950" />
      <path d="M22 22C13 12 24 9 37 5q13-5 26 0c14 4 22 7 15 17l-5 6H28Z" fill="url(#pilot-cap)" stroke="#fff" strokeWidth="1.6" />
      <path d="M25 23q25-8 50 0v5q-25-6-50 0Z" fill="#f43c5d" />
      <path d="M24 29q25-8 52 0-5 5-26 5t-26-5" fill="#122037" />
      <path d="M37 11l9 1 4-4 4 4 10-1-4 5-6 1-4 3-4-3-6-1Z" fill="#ffd777" />
    </g>
  </svg>;
}

function Launcher({ button, open, hide, move }) {
  const drag = useRef(null);

  function start(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const { left, top } = event.currentTarget.getBoundingClientRect();
    drag.current = { x: event.clientX, y: event.clientY, left, top, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function reposition(event) {
    const origin = drag.current;
    if (!origin || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (!origin.moved && Math.hypot(dx, dy) < 6) return;
    origin.moved = true;
    move(origin.left + dx, origin.top + dy);
  }

  function keyDown(event) {
    if (event.key === 'Delete') hide();
    if (event.key === 'Home') {
      event.preventDefault();
      move();
    }
    const delta = moves[event.key];
    if (!delta) return;
    event.preventDefault();
    const { left, top } = event.currentTarget.getBoundingClientRect();
    move(left + delta[0], top + delta[1]);
  }

  return <>
    <button ref={button} type="button" className="pilot-launch" aria-label="Open AI travel assistant"
      aria-haspopup="dialog" aria-describedby="pilot-instructions" title="Ask TripPilot · Drag to move"
      onPointerDown={start} onPointerMove={reposition} onKeyDown={keyDown}
      onClick={event => { if (!event.detail || !drag.current?.moved) open(); }}>
      <Pilot />
      <span aria-hidden="true">AI</span>
    </button>
    <span className="visually-hidden" id="pilot-instructions">Drag or use arrow keys to move. Home resets the position. Delete hides the assistant until you reopen it in the footer.</span>
    <button className="pilot-remove" type="button" title="Hide assistant · Restore in the footer" aria-label="Hide assistant" onClick={hide}>
      <X size={13} />
    </button>
  </>;
}

function Source({ url }) {
  if (!url?.startsWith('https://')) return null;
  const label = url.startsWith('https://www.google.com/maps/') ? 'Open Google Maps'
    : url.startsWith('https://creativecommons.org/') ? 'CC BY 4.0' : 'Read source';
  return <a href={url} target="_blank" rel="noreferrer">{label} <ArrowUpRight size={14} /></a>;
}

function ModelOptions() {
  const { phase } = useSyncExternalStore(subscribeModel, modelStatus);
  return <details className="pilot-model">
    <summary>
      {phase === 'ready' ? 'On-device AI is ready' : phase === 'loading' ? 'Loading on-device AI…' : 'Enable free on-device AI'}
      <ChevronDown size={16} aria-hidden="true" />
    </summary>
    <DeviceModelControl />
  </details>;
}

function ChatPanel({ chat, tripId, guest, minimize, hide, message, setMessage }) {
  const panel = useRef(null);
  const log = useRef(null);
  const { conversation, busy, error, pendingMessage, reset } = chat;
  const proposal = conversation?.messages.at(-1)?.proposal;
  const fullChat = conversation?._id ? '/assistant?conversation=' + conversation._id
    : tripId ? '/assistant?trip=' + tripId : '/assistant';

  useEffect(() => {
    const box = panel.current;
    box.focus({ preventScroll: true });
    // Keep the composer above the phone's software keyboard.
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    function measure() {
      box.style.setProperty('--pilot-keyboard', Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + 'px');
      box.style.setProperty('--pilot-screen', viewport.height + 'px');
    }
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, []);

  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
  }, [conversation, busy, error]);

  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) minimize();
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [minimize]);

  async function ask(value) {
    const text = value.trim();
    if (!text || busy) return;
    setMessage('');
    if (!await chat.send(text, tripId)) setMessage(current => current || text);
  }

  return <section className="pilot-panel" role="dialog" aria-label="TripPilot travel assistant" ref={panel} tabIndex={-1}>
    <div className="pilot-bar">
      <Pilot />
      <div><strong>TripPilot AI</strong><small>{tripId ? 'This trip' : guest ? 'Guest chat' : 'Saved chat'}</small></div>
      {conversation && <button type="button" title="New chat" aria-label="New chat" disabled={busy} onClick={() => { reset(); setMessage(''); }}><Plus size={18} /></button>}
      {!guest && <Link title="Open full conversation" aria-label="Open full conversation" to={fullChat} onClick={minimize}><Maximize2 size={16} /></Link>}
      <button type="button" title="Minimize" aria-label="Minimize assistant" onClick={minimize}><Minus size={18} /></button>
      <button type="button" title="Hide assistant · Restore in the footer" aria-label="Hide assistant" onClick={hide}><X size={18} /></button>
    </div>
    <div ref={log} className="pilot-log" role="log" aria-label="Assistant messages">
      {!conversation && !busy && <div className="pilot-start">
        <strong>{tripId ? 'What would you like to change?' : 'Where are you headed?'}</strong>
        <p>{tripId ? 'Ask about your saved itinerary, the weather or your budget.' : 'Tell me your dates, budget and who’s coming. I’ll help you plan.'}</p>
        {(tripId ? tripSuggestions : suggestions).map(prompt =>
          <button key={prompt} type="button" onClick={() => ask(prompt)}>{prompt}</button>)}
      </div>}
      {conversation?.messages.map(item => <div key={item._id} className={'pilot-bubble pilot-' + item.role}>
        <small>{item.role === 'user' ? 'You' : item.source || 'TripPilot'}</small>
        <p>{item.content}</p>
        <Source url={item.sourceUrl} />
      </div>)}
      {busy && <><div className="pilot-bubble pilot-user"><p>{pendingMessage}</p></div><p>Working on your question…</p></>}
      {proposal && !busy && <Link className="pilot-review" onClick={minimize} to={proposal.type === 'tripDraft' ? '/plan?' + new URLSearchParams(proposal.fields) : fullChat}>
        {proposal.type === 'tripDraft' ? 'Review trip draft' : 'Review proposed change'} <ArrowUpRight size={16} />
      </Link>}
      {error && <p role="alert">{error}</p>}
    </div>
    <ModelOptions />
    <form className="pilot-composer" onSubmit={event => { event.preventDefault(); ask(message); }}>
      <input type="text" aria-label="Ask TripPilot" autoComplete="off" maxLength={1600} enterKeyHint="send"
        value={message} onChange={event => setMessage(event.target.value)} placeholder="Ask TripPilot…" />
      <button type="submit" aria-label="Send message" disabled={busy || !message.trim()}><Send size={18} /></button>
    </form>
  </section>;
}

function Companion({ tripId, guest }) {
  const chat = useChat(null, guest);
  const [mode, setMode] = useState(() => isHidden() ? 'hidden' : 'closed');
  const [position, setPosition] = useState();
  const [message, setMessage] = useState('');
  const button = useRef(null);

  function hide() {
    setMode('hidden');
    try { localStorage.setItem(hiddenKey, 'yes'); } catch { /* Keep it hidden for this session. */ }
  }

  function open() {
    setMode('open');
    try { localStorage.removeItem(hiddenKey); } catch { /* Storage may be disabled. */ }
  }

  const minimize = useCallback(() => {
    setMode('closed');
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    window.addEventListener('trippilot:open-assistant', open);
    return () => window.removeEventListener('trippilot:open-assistant', open);
  }, []);

  function move(x, y) {
    setPosition(x == null ? undefined : { '--pilot-x': x + 'px', '--pilot-y': y + 'px' });
  }

  if (mode === 'hidden') return null;
  return <div className={'travel-companion' + (position ? ' moved' : ' docked')} style={position}>
    {mode === 'open'
      ? <ChatPanel chat={chat} tripId={tripId} guest={guest} minimize={minimize} hide={hide} message={message} setMessage={setMessage} />
      : <Launcher button={button} open={open} hide={hide} move={move} />}
  </div>;
}

export default function TravelCompanion() {
  const { user, loading } = useAuth();
  const fullPage = useMatch('/assistant');
  const trip = useMatch('/trips/:id');
  const tripId = user && trip?.params.id;
  if (loading || fullPage) return null;
  return <Companion key={(user?.id ?? 'guest') + ':' + (tripId ?? '')} guest={!user} tripId={tripId} />;
}
