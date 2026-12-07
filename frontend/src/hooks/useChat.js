import { useState } from 'react';
import { chatService } from '../services/chatService.js';

export function useChat(initialConversation = null) {
  const [conversation, setConversation] = useState(initialConversation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingMessage, setPendingMessage] = useState('');

  async function send(message, tripId) {
    setBusy(true);
    setError('');
    setPendingMessage(message);
    try {
      const result = await chatService.send({
        message,
        ...(conversation ? { conversationId: conversation._id } : tripId ? { tripId } : {}),
      });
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
  }

  return { conversation, busy, pendingMessage, error, send, reset };
}
