export function recentMessages(messages) {
  return messages.slice(-10).map(({ role, content }) => ({ role, content: content.slice(0, 1500) }));
}
