import { useState } from 'react';
import { chatService } from '../services/chatService.js';
import { answerOnDevice, modelStatus } from '../services/deviceModel.js';

async function guestTurn(message, preferDevice, previous = []) {
  const history = previous.slice(-16).map(({ role, content }) => ({ role, content: content.slice(0, 1600) }));
  let reply = await chatService.ask({ message, preferDevice, history });
  if (reply.kind === 'device-request') {
    const answer = await answerOnDevice(message, reply).catch(() => null);
    reply = answer ? { content: answer, source: 'On-device AI' } : await chatService.ask({ message, history });
  }
  return { messages: [
    ...previous.slice(-78),
    { _id: crypto.randomUUID(), role: 'user', content: message },
    { _id: crypto.randomUUID(), role: 'assistant', ...reply },
  ] };
}

export function useChat(initialConversation = null, guest = false) {
  const [conversation, setConversation] = useState(initialConversation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingMessage, setPendingMessage] = useState('');
  const [useGroq, setUseGroq] = useState(false);

  async function send(message, tripId) {
    setBusy(true);
    setError('');
    setPendingMessage(message);
    try {
      const fields = {
        message,
        preferDevice: !useGroq && modelStatus().phase === 'ready',
        ...(!guest && useGroq && { useGroq: true }),
        ...(conversation ? { conversationId: conversation._id } : tripId ? { tripId } : {}),
      };
      let result = guest
        ? await guestTurn(message, fields.preferDevice, conversation?.messages)
        : await chatService.send(fields);
      if (result.kind === 'device-request') {
        const deviceAnswer = await answerOnDevice(message, result).catch(() => null);
        result = await chatService.send(deviceAnswer
          ? { ...fields, deviceAnswer, expectedRevision: result.revision }
          : { ...fields, preferDevice: false });
      }
      setConversation(result);
      return true;
    } catch (issue) {
      setError(issue.message);
      return false;
    } finally {
      setPendingMessage('');
      setBusy(false);
    }
  }

  function reset() {
    setConversation(null);
    setError('');
    setUseGroq(false);
  }

  return { conversation, busy, pendingMessage, error, send, reset, useGroq, setUseGroq };
}
