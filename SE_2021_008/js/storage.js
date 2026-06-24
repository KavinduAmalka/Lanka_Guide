/**
 * storage.js
 * LocalStorage persistence layer for the Favorites bookmarking system.
 * Keys and serialization are centralized here for viva-friendly maintenance.
 */

/** @type {string} LocalStorage key for persisted favorite attraction IDs */
const FAVORITES_STORAGE_KEY = 'lankaGuide_favorites';

/**
 * Validate that parsed storage data is an array of string ids.
 * @param {unknown} data
 * @returns {boolean}
 */
function isValidFavoritesArray(data) {
  return (
    Array.isArray(data) &&
    data.every((id) => typeof id === 'string' && id.length > 0)
  );
}

/**
 * Read the list of favorited attraction IDs from LocalStorage.
 * @returns {string[]} Array of attraction id strings (empty if none saved)
 */
export function getFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (raw === null || raw === '') {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!isValidFavoritesArray(parsed)) {
      console.warn('[storage] Corrupted favorites data — resetting to empty list.');
      return [];
    }

    return parsed;
  } catch (err) {
    console.warn('[storage] Failed to read favorites:', err);
    return [];
  }
}

/**
 * Persist the full favorites list to LocalStorage.
 * @param {string[]} favoriteIds - Attraction ids to store
 * @returns {boolean} True if save succeeded
 */
export function saveFavorites(favoriteIds) {
  const ids = Array.isArray(favoriteIds) ? favoriteIds : [];

  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(ids));
    return true;
  } catch (err) {
    console.error('[storage] Could not save favorites (quota or privacy block):', err);
    return false;
  }
}

/**
 * Add a single attraction id to favorites (no duplicates).
 * @param {string} attractionId
 * @returns {string[]} Updated favorites list
 */
export function addFavorite(attractionId) {
  if (!attractionId || typeof attractionId !== 'string') {
    return getFavorites();
  }

  const favorites = getFavorites();
  if (favorites.includes(attractionId)) {
    return favorites;
  }

  favorites.push(attractionId);
  saveFavorites(favorites);
  return favorites;
}

/**
 * Remove an attraction id from favorites.
 * @param {string} attractionId
 * @returns {string[]} Updated favorites list
 */
export function removeFavorite(attractionId) {
  if (!attractionId || typeof attractionId !== 'string') {
    return getFavorites();
  }

  const favorites = getFavorites().filter((id) => id !== attractionId);
  saveFavorites(favorites);
  return favorites;
}

/**
 * Toggle favorite state for an attraction.
 * @param {string} attractionId
 * @returns {{ ids: string[], isFavorite: boolean }} Updated list and new state
 */
export function toggleFavorite(attractionId) {
  if (isFavorite(attractionId)) {
    const ids = removeFavorite(attractionId);
    return { ids, isFavorite: false };
  }

  const ids = addFavorite(attractionId);
  return { ids, isFavorite: true };
}

/**
 * Check whether an attraction is currently favorited.
 * @param {string} attractionId
 * @returns {boolean}
 */
export function isFavorite(attractionId) {
  if (!attractionId || typeof attractionId !== 'string') {
    return false;
  }
  return getFavorites().includes(attractionId);
}

/**
 * Clear all favorites (optional utility for testing / reset).
 * @returns {void}
 */
export function clearFavorites() {
  try {
    localStorage.removeItem(FAVORITES_STORAGE_KEY);
  } catch (err) {
    console.warn('[storage] Could not clear favorites:', err);
  }
}

export { FAVORITES_STORAGE_KEY };
