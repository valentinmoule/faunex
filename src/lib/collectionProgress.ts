export const COLLECTION_FILTERS = ['all', 'inProgress', 'completed'] as const;
export type CollectionFilter = typeof COLLECTION_FILTERS[number];

export function parseCollectionFilter(value: string | null): CollectionFilter {
  if (value === 'notStarted') return 'inProgress';
  return COLLECTION_FILTERS.includes(value as CollectionFilter) ? value as CollectionFilter : 'all';
}

export function collectionFilterParams(previous: URLSearchParams, filter: CollectionFilter): URLSearchParams {
  const next = new URLSearchParams(previous);
  next.set('tab', 'collections');
  if (filter === 'all') next.delete('collectionFilter');
  else next.set('collectionFilter', filter);
  return next;
}

export function matchesCollectionFilter(filter: CollectionFilter, captured: number, total: number, locked = false): boolean {
  if (filter === 'all') return true;
  if (locked || total <= 0) return false;
  if (filter === 'completed') return captured >= total;
  return captured < total;
}