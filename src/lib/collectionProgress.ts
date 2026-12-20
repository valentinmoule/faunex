export const COLLECTION_FILTERS = ['all', 'inProgress', 'notStarted', 'completed'] as const;
export type CollectionFilter = typeof COLLECTION_FILTERS[number];

export function parseCollectionFilter(value: string | null): CollectionFilter {
  return COLLECTION_FILTERS.includes(value as CollectionFilter) ? value as CollectionFilter : 'all';
}

export function matchesCollectionFilter(filter: CollectionFilter, captured: number, total: number, locked = false): boolean {
  if (filter === 'all') return true;
  if (locked || total <= 0) return false;
  if (filter === 'completed') return captured >= total;
  if (filter === 'notStarted') return captured === 0;
  return captured > 0 && captured < total;
}