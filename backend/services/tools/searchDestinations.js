import { Destination } from '../../models/Destination.js';
import { catalog } from '../travel/catalog.js';

export async function seedCatalog() {
  await Destination.init();
  await Destination.bulkWrite(catalog.map((entry) => ({
    updateOne: { filter: { slug: entry.slug }, update: { $set: entry }, upsert: true },
  })));
}

export async function searchDestinations({ query = '', interest = '', maxDailyInr } = {}) {
  const stored = Destination.db.readyState === 1 ? await Destination.find({}).limit(200).lean() : [];
  const bySlug = new Map(catalog.map((entry) => [entry.slug, entry]));
  for (const entry of stored) bySlug.set(entry.slug, entry);

  const term = query.trim().toLowerCase();
  const tag = interest.trim().toLowerCase();
  return [...bySlug.values()].filter((entry) => {
    const matchesQuery = [entry.slug, entry.name, entry.country, ...entry.interests].some((value) => value.toLowerCase().includes(term));
    const matchesTag = !tag || entry.interests.some((value) => value.toLowerCase() === tag);
    const matchesBudget = !maxDailyInr || (entry.estimatedBudget.currency === 'INR' && entry.estimatedBudget.min <= maxDailyInr);
    return matchesQuery && matchesTag && matchesBudget;
  });
}

export async function getGuide(value) {
  const term = value.trim().toLowerCase();
  const results = await searchDestinations({ query: value });
  return results.find((entry) => entry.slug === term || entry.name.toLowerCase() === term) ?? null;
}
