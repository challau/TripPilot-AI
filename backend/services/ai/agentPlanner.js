export function planIntent(message, trip, history = []) {
  if (/\b(?:spent|actual (?:expenses?|spending)|remaining budget|money left|how much (?:is )?left|record (?:an? )?expense)\b/i.test(message)) return 'spending';
  if (trip && /\b(?:search|find|show|check|compare|look up)\b/i.test(message) && /\b(?:flights?|hotels?|trains?|bus|buses)\b/i.test(message) &&
      !/\b(?:swap|replace|change|reschedule)\b/i.test(message)) return 'search';
  const draft = history.at(-1)?.proposal?.type === 'tripDraft';
  if (
    /\b(?:swap|replace)\b.*\b(?:day|morning|afternoon|evening|activity|walk|itinerary)\b|change.*activity/i.test(
      message,
    )
  )
    return "activity";
  if (
    trip &&
    /\b(?:change|move|extend|shorten|shift|reschedule)\b.*\b(?:dates?|trip|stay|departure|return)\b/i.test(
      message,
    )
  )
    return "dates";
  if (
    /\b(?:plan|draft|create|build|make)(?: me)? (?:an? |my )?(?:\w+ )?(?:trip|itinerary)\b|\b(?:travel(?:l?ing)?|going) from .+ to\b|\bplan everything\b/i.test(
      message,
    )
  )
    return "plan";
  if (
    !trip &&
    draft &&
    /\d{4}-\d{2}-\d{2}|\b(?:travell?ers?|people|from)\b|[₹$€£]|\b\d+ days?\b/i.test(message)
  )
    return "plan";
  if (
    /\b(?:find|suggest|which|where|destinations?)\b.*\b(?:under|within|afford)\b/i.test(
      message,
    )
  )
    return "discovery";
  if (
    /\b(?:budget|cheaper|costs?|expenses?|estimate|afford|how much)\b/i.test(
      message,
    )
  )
    return "budget";
  if (/\b(?:weather|forecast|rain tomorrow)\b/i.test(message)) return "weather";
  if (/\b(?:hotels?|accommodation|where to stay)\b/i.test(message))
    return "stays";
  if (/\b(?:transport|flights?|trains?|buses|bus routes?)\b/i.test(message))
    return "transport";
  if (
    /\b(?:attractions?|nearby|things to do|restaurants?|maps?|directions|places to visit|what (?:should|can) (?:i|we) see)\b/i.test(
      message,
    )
  )
    return "places";
  if (
    /\b(?:find|suggest|recommend|explore)\b.*\bdestinations?\b/i.test(message)
  )
    return "discovery";
  return "general";
}
