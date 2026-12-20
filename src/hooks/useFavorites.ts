import { useCallback, useEffect, useState } from 'react';

function storageKey(profileId: string): string {
  return `radiotedu_togg_${profileId}_favorites_v1`;
}

function readFavorites(profileId: string): string[] {
  try {
    const raw = localStorage.getItem(storageKey(profileId));
    if (!raw) return ['radiotedu-main'];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : ['radiotedu-main'];
  } catch {
    return ['radiotedu-main'];
  }
}

export function useFavorites(profileId: string) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readFavorites(profileId));

  useEffect(() => {
    setFavoriteIds(readFavorites(profileId));
  }, [profileId]);

  const toggleFavorite = useCallback(
    (stationId: string) => {
      setFavoriteIds((prev) => {
        const next = prev.includes(stationId)
          ? prev.filter((id) => id !== stationId)
          : [...prev, stationId];
        try {
          localStorage.setItem(storageKey(profileId), JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [profileId],
  );

  const isFavorite = useCallback(
    (stationId: string) => favoriteIds.includes(stationId),
    [favoriteIds],
  );

  return { favoriteIds, isFavorite, toggleFavorite };
}
