import { searchDestinations } from './searchDestinations.js';
import { estimateBudget } from './calculateBudget.js';

export async function affordableDestinations(criteria) {
  const guides = await searchDestinations();
  const results = await Promise.all(guides.map(async (guide) => ({
    name: guide.name, slug: guide.slug, country: guide.country, estimate: await estimateBudget(criteria, guide),
  })));
  const comparable = results.filter((row) => row.estimate.destinationSpecific);
  return { searched: comparable.length, excluded: results.length - comparable.length,
    items: comparable.filter((row) => row.estimate.difference >= 0).sort((a, b) => a.estimate.total - b.estimate.total) };
}
