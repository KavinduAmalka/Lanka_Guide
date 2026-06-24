/**
 * geo.js
 * HTML5 Geolocation API integration and haversine distance calculations.
 */

/** Earth radius in kilometres (standard haversine constant) */
const EARTH_RADIUS_KM = 6371;

/**
 * Convert degrees to radians for trigonometric functions.
 * @param {number} degrees
 * @returns {number}
 */
const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Map Geolocation API error codes to human-friendly Sri Lankan English messages.
 * @param {GeolocationPositionError} error
 * @returns {string}
 */
function getGeolocationErrorMessage(error) {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'Location permission was denied. Please allow location access in your browser so we can show how far you are from each attraction.';
    case error.POSITION_UNAVAILABLE:
      return 'Your location could not be found right now. Please check that GPS or location services are turned on and try again.';
    case error.TIMEOUT:
      return 'Finding your location took too long. Please try again when you have a stronger mobile or Wi‑Fi signal.';
    default:
      return 'We could not access your location. Please try again later.';
  }
}

/**
 * Request the user's current position via navigator.geolocation.
 * Wraps the callback-based API in a Promise for async/await usage in app.js.
 *
 * @param {PositionOptions} [options] - Optional geolocation options (timeout, enableHighAccuracy)
 * @returns {Promise<{ latitude: number, longitude: number, accuracy: number }>}
 */
export function getUserLocation(options = {}) {
  const defaultOptions = {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 60000,
    ...options,
  };

  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(
        new Error(
          'Geolocation is not supported on this browser. Distances cannot be calculated.'
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (error) => {
        reject(new Error(getGeolocationErrorMessage(error)));
      },
      defaultOptions
    );
  });
}

/**
 * Calculate great-circle distance between two WGS84 coordinates (haversine).
 *
 * @param {number} lat1 - Origin latitude in degrees
 * @param {number} lon1 - Origin longitude in degrees
 * @param {number} lat2 - Destination latitude in degrees
 * @param {number} lon2 - Destination longitude in degrees
 * @returns {number} Distance in kilometres
 */
export function calculateDistance(lat1, lon1, lat2, lon2) {
  const φ1 = toRadians(lat1);
  const φ2 = toRadians(lat2);
  const Δφ = toRadians(lat2 - lat1);
  const Δλ = toRadians(lon2 - lon1);

  const sinHalfΔφ = Math.sin(Δφ / 2);
  const sinHalfΔλ = Math.sin(Δλ / 2);

  const a =
    sinHalfΔφ * sinHalfΔφ +
    Math.cos(φ1) * Math.cos(φ2) * sinHalfΔλ * sinHalfΔλ;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_KM * c;
}

/**
 * Format a distance in kilometres for display in the UI.
 *
 * @param {number} distanceKm - Distance in kilometres
 * @returns {string} Human-readable label (e.g. "2.4 km away" or "850 m away")
 */
export function formatDistance(distanceKm) {
  if (distanceKm == null || Number.isNaN(distanceKm)) {
    return '';
  }

  if (distanceKm < 1) {
    const metres = Math.round(distanceKm * 1000);
    return `${metres} m away`;
  }

  return `${distanceKm.toFixed(1)} km away`;
}

/**
 * Check whether user coordinates are valid for distance calculation.
 * @param {{ latitude: number, longitude: number } | null} userCoords
 * @returns {boolean}
 */
function hasValidUserCoords(userCoords) {
  return (
    userCoords != null &&
    typeof userCoords.latitude === 'number' &&
    typeof userCoords.longitude === 'number' &&
    !Number.isNaN(userCoords.latitude) &&
    !Number.isNaN(userCoords.longitude)
  );
}

/**
 * Attach distance (km) to each attraction object when user coords are known.
 *
 * @param {Array<{ latitude: number, longitude: number }>} attractions
 * @param {{ latitude: number, longitude: number } | null} userCoords
 * @returns {Array} Attractions enriched with a `distanceKm` field (or original if no coords)
 */
export function enrichAttractionsWithDistance(attractions, userCoords) {
  if (!Array.isArray(attractions)) {
    return [];
  }

  if (!hasValidUserCoords(userCoords)) {
    return attractions.map((attraction) => ({ ...attraction }));
  }

  const { latitude: userLat, longitude: userLon } = userCoords;

  return attractions.map((attraction) => {
    const distanceKm = calculateDistance(
      userLat,
      userLon,
      attraction.latitude,
      attraction.longitude
    );

    return {
      ...attraction,
      distanceKm,
    };
  });
}

/**
 * Build a Google Maps deep-link URL for directions / search.
 * Uses standard HTTPS production endpoint with query parameters.
 *
 * @param {number} latitude
 * @param {number} longitude
 * @param {string} [label] - Optional place name for the query string
 * @returns {string} HTTPS Google Maps search URL
 */
export function buildGoogleMapsUrl(latitude, longitude, label = '') {
  const query = label
    ? encodeURIComponent(`${label} Sri Lanka`) // Adding Sri Lanka for higher accuracy
    : encodeURIComponent(`${latitude},${longitude}`);
  
  // FIXED: Correct interpolation syntax ${query} and valid production URL
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/**
 * Build a geo: URI for native map handlers on supported mobile browsers.
 *
 * @param {number} latitude
 * @param {number} longitude
 * @returns {string} geo URI
 */
export function buildGeoUri(latitude, longitude) {
  return `geo:${latitude},${longitude}`;
}

/**
 * Resolve coordinates for an address query in Sri Lanka using OpenStreetMap Nominatim.
 *
 * @param {string} address - The query text (e.g. "Colombo")
 * @returns {Promise<{ latitude: number, longitude: number, name: string }>} Coordinates and resolved name
 */
export async function geocodeAddress(address) {
  if (!address || address.trim() === '') {
    throw new Error('Please enter a location name.');
  }

  const query = encodeURIComponent(`${address.trim()}, Sri Lanka`);
  const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`;

  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'LankaGuideApp/1.0'
    }
  });

  if (!response.ok) {
    throw new Error('Location service is currently unavailable. Please try again.');
  }

  const data = await response.json();
  if (Array.isArray(data) && data.length > 0) {
    const place = data[0];
    return {
      latitude: parseFloat(place.lat),
      longitude: parseFloat(place.lon),
      name: place.display_name.split(',')[0] // Clean up long address to the primary city/name
    };
  } else {
    throw new Error('Location not found. Try another city name (e.g., Colombo, Negombo).');
  }
}

/**
 * Asynchronously fetch driving distances from OSRM table service.
 * Bypasses Haversine values, resolves coordinates in Sri Lanka via OSM road networks.
 *
 * @param {Array} attractions - Array of attraction objects
 * @param {{ latitude: number, longitude: number } | null} userCoords - User coordinates
 * @returns {Promise<Array>} Attractions enriched with driving distance statuses
 */
export async function enrichWithDrivingDistance(attractions, userCoords) {
  if (!Array.isArray(attractions)) {
    return [];
  }

  // If no valid coordinates, return attractions as-is
  if (!userCoords || userCoords.latitude == null || userCoords.longitude == null) {
    return attractions.map(a => ({
      ...a,
      distanceKm: null,
      distanceStatus: 'none',
      distanceError: null
    }));
  }

  // 1. Prepare coordinate query sequence: user location first, then all destinations
  const coordsString = [
    `${userCoords.longitude},${userCoords.latitude}`,
    ...attractions.map(a => `${a.longitude},${a.latitude}`)
  ].join(';');

  const url = `https://router.project-osrm.org/table/v1/driving/${coordsString}?sources=0&annotations=distance`;

  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`OSRM HTTP error: ${response.status}`);
    }

    const data = await response.json();
    if (data.code === 'Ok' && Array.isArray(data.distances) && data.distances[0]) {
      const distancesRow = data.distances[0];

      return attractions.map((attraction, idx) => {
        // idx + 1 because first coordinate in the table query is the user
        const distanceMeters = distancesRow[idx + 1];
        if (distanceMeters != null && !Number.isNaN(distanceMeters)) {
          return {
            ...attraction,
            distanceKm: distanceMeters / 1000,
            distanceStatus: 'loaded',
            distanceError: null
          };
        }
        return {
          ...attraction,
          distanceKm: null,
          distanceStatus: 'error',
          distanceError: 'server_error'
        };
      });
    } else {
      throw new Error(`OSRM returned code: ${data.code}`);
    }
  } catch (err) {
    console.warn('[geo] OSRM driving distance retrieval failed:', err);
    
    // Check network connectivity to determine error message
    const errorType = navigator.onLine ? 'server_error' : 'offline';
    
    return attractions.map(a => ({
      ...a,
      distanceKm: null,
      distanceStatus: 'error',
      distanceError: errorType
    }));
  }
}

export { EARTH_RADIUS_KM };
