export function planIntent(message, trip, history) {
  if (/replace|swap|change.*activity/i.test(message)) return 'activity';
  if (/change.*date|move.*date|\d{4}-\d{2}-\d{2}/i.test(message) && trip) return 'dates';
  if (/\b(?:plan|draft|create|build|make)(?: me)? (?:an? |my )?(?:\w+ )?(?:trip|itinerary)\b|\b(?:travel(?:l?ing)?|going) from .+ to\b|\bplan everything\b/i.test(message)) return 'plan';
  if (!trip && /\d{4}-\d{2}-\d{2}/.test(message) && history.at(-1)?.proposal?.type === 'tripDraft') return 'plan';
  if (/budget|reduce|cheap|cost|expens/i.test(message) && !/find|suggest.*destination/i.test(message)) return 'budget';
  if (/weather|rain|forecast/i.test(message)) return 'weather';
  if (/hotel|stay|accommodation/i.test(message)) return 'stays';
  if (/transport|flight|train|bus/i.test(message)) return 'transport';
  if (/attraction|nearby|things to do|restaurant/i.test(message)) return 'places';
  return 'discovery';
}
