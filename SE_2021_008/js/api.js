/**
 * api.js
 * Fetch API module — loads attraction data from the local mock REST JSON file.
 */

/** Default path to the mock REST data source (relative to index.html) */
const ATTRACTIONS_ENDPOINT = 'data/attractions.json';

/**
 * Fetch all attractions from the mock API (local JSON file).
 * Uses native fetch with async/await; throws on network or parse failures
 * so app.js can surface user-friendly error UI.
 *
 * @param {string} [endpoint=ATTRACTIONS_ENDPOINT] - Override URL for testing
 * @returns {Promise<{ meta?: object, attractions: Array }>} Parsed JSON payload
 */
export async function fetchAttractions(endpoint = ATTRACTIONS_ENDPOINT) {
  const response = await fetch(endpoint);
  
  if (!response.ok) {
    throw new Error(`HTTP Error! Status: ${response.status}`);
  }
  
  const data = await response.json();
  return data;
}

/**
 * Fetch a single attraction by id (client-side filter after full load).
 *
 * @param {string} id - Attraction id
 * @param {string} [endpoint] - Optional endpoint override
 * @returns {Promise<object|null>} Matching attraction or null
 */
export async function fetchAttractionById(id, endpoint) {
  const { attractions } = await fetchAttractions(endpoint);
  return attractions.find((a) => a.id === id) ?? null;
}

/**
 * Filter attractions by category label (Hotels | Nature | Historical).
 *
 * @param {Array} attractions
 * @param {string} category - Category name or "all"
 * @returns {Array} Filtered list
 */
export function filterByCategory(attractions, category) {
  if (!attractions) return [];
  if (category === 'all') return attractions;
  return attractions.filter((a) => a.category.toLowerCase() === category.toLowerCase());
}

export { ATTRACTIONS_ENDPOINT };