import { providerJson } from '../travel/providerHttp.js';

export async function referenceAnswer(message) {
  const match = message.trim().match(/^(?:what (?:is|are)|who (?:is|was)|define|tell me about|explain)\s+(.{2,75}?)[?!.]*$/iu);
  if (!match || !/^[\p{L}\p{M} '\u2019-]+$/u.test(match[1])) return null;
  const topic = match[1].replace(/^(?:an?|the)\s+/i, '');
  const query = new URLSearchParams({ action: 'query', titles: topic, redirects: '1', prop: 'extracts|info|pageprops',
    exintro: '1', explaintext: '1', exsentences: '2', inprop: 'url', format: 'json', formatversion: '2' });
  try {
    const data = await providerJson('https://en.wikipedia.org/w/api.php?' + query, {
      headers: { 'User-Agent': 'TripPilotAI/1.0 (https://github.com/challau/TripPilot-AI)' },
    });
    const page = data.query?.pages?.[0];
    if (!page?.extract || page.pageprops?.disambiguation !== undefined || !page.fullurl?.startsWith('https://en.wikipedia.org/')) return null;
    return { content: page.extract.slice(0, 1500), source: 'Wikipedia · ' + page.title, sourceUrl: page.fullurl };
  } catch { return null; }
}
