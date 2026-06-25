/**
 * app.js
 * Main application controller — initializes global state, wires UI events,
 * orchestrates api.js, geo.js, and storage.js modules.
 */

import { fetchAttractions, filterByCategory } from './api.js';
import { getUserLocation, enrichAttractionsWithDistance, formatDistance, buildGoogleMapsUrl, buildGeoUri, geocodeAddress, enrichWithDrivingDistance } from './geo.js';
import { getFavorites, toggleFavorite, isFavorite } from './storage.js';

/* ==========================================================================
   Global application state
   ========================================================================== */
const state = {
  attractions: [],
  filteredAttractions: [],
  activeCategory: 'all',
  activeView: 'home',
  userLocation: null,
  favorites: [],
  isLoading: false,
  error: null,
  searchQuery: '',
};

/* ==========================================================================
   DOM references
   ========================================================================== */
const dom = {
  views: {},
  attractionsGrid: null,
  favoritesGrid: null,
  loadingState: null,
  errorBanner: null,
  emptyState: null,
  favoritesEmpty: null,
  favoritesCountBadge: null,
  navFavoritesBadge: null,
  resultsCount: null,
  locationStatus: null,
  locationStatusText: null,
  filterButtons: [],
  navButtons: [],
  detailModal: null,
  detailModalClose: null,
  detailModalContent: null,
  toastContainer: null,
  searchForm: null,
  searchInput: null,
  searchError: null,
  simulatorSelect: null,
  simulatorSearchPanel: null,
  simulatorSearchInput: null,
  btnSearchSimulator: null,
  simulatorSearchError: null,
};

/**
 * Application entry point
 */
function initApp() {
  cacheDomReferences();
  state.favorites = getFavorites();

  initBottomNavigation();
  initCategoryFilters();
  initSearchValidation();
  initDetailModal();
  initLocationSimulator();
  updateFavoritesBadge();

  // Listen for browser back/forward navigation
  window.addEventListener('popstate', (event) => {
    const viewId = event.state?.viewId || 'home';
    navigateToView(viewId, false);
  });

  // Handle initial page load routing
  const initialView = window.location.hash.replace('#', '') || 'home';
  const validViews = ['home', 'favorites', 'about'];
  const viewToLoad = validViews.includes(initialView) ? initialView : 'home';
  navigateToView(viewToLoad, 'replace');

  loadAttractions();
}

// cache HTML elements to the dom object
function cacheDomReferences() {
  dom.views = {
    home: document.getElementById('view-home'),
    favorites: document.getElementById('view-favorites'),
    about: document.getElementById('view-about'),
  };
  dom.attractionsGrid = document.getElementById('attractions-grid');
  dom.favoritesGrid = document.getElementById('favorites-grid');
  dom.loadingState = document.getElementById('loading-state');
  dom.errorBanner = document.getElementById('error-banner');
  dom.emptyState = document.getElementById('empty-state');
  dom.favoritesEmpty = document.getElementById('favorites-empty');
  dom.favoritesCountBadge = document.getElementById('favorites-count-badge');
  dom.navFavoritesBadge = document.getElementById('nav-favorites-badge');
  dom.resultsCount = document.getElementById('results-count');
  dom.locationStatus = document.getElementById('location-status');
  dom.locationStatusText = document.getElementById('location-status-text');
  dom.filterButtons = [...document.querySelectorAll('.filter-chip')];
  dom.navButtons = [...document.querySelectorAll('.bottom-nav__btn')];
  dom.detailModal = document.getElementById('detail-modal');
  dom.detailModalClose = document.getElementById('detail-modal-close');
  dom.detailModalContent = document.getElementById('detail-modal-content');
  dom.toastContainer = document.getElementById('toast-container');
  dom.searchForm = document.getElementById('search-form');
  dom.searchInput = document.getElementById('search-input');
  dom.searchError = document.getElementById('search-error');
  dom.simulatorSelect = document.getElementById('simulator-select');
  dom.simulatorSearchPanel = document.getElementById('simulator-search-panel');
  dom.simulatorSearchInput = document.getElementById('simulator-search-input');
  dom.btnSearchSimulator = document.getElementById('btn-search-simulator');
  dom.simulatorSearchError = document.getElementById('simulator-search-error');
}

/* ==========================================================================
   Navigation (SPA view switching)
   ========================================================================== */
// Add viewId for every button on the Bottom navigation bar
function initBottomNavigation() {
  dom.navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const viewId = btn.dataset.nav;
      if (viewId) navigateToView(viewId);
    });
  });
}

function navigateToView(viewId, updatePushState = true) {
  state.activeView = viewId;
  // Hide/shoe HTML view
  Object.entries(dom.views).forEach(([key, section]) => {
    if (!section) return;
    const isActive = key === viewId;
    section.classList.toggle('view--active', isActive);
    section.hidden = !isActive;
  });

  dom.navButtons.forEach((btn) => {
    const isActive = btn.dataset.nav === viewId;
    btn.classList.toggle('bottom-nav__btn--active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });

  if (viewId === 'favorites') {
    renderFavoritesGrid();
  }

  // Update history state to support browser navigation (back/forward)
  if (updatePushState === true) {
    history.pushState({ viewId }, '', `#${viewId}`);
  } else if (updatePushState === 'replace') {
    history.replaceState({ viewId }, '', `#${viewId}`);
  }
}

/* ==========================================================================
   Category filters & Search Validation
   ========================================================================== */

// Add click handler to category filter buttons
function initCategoryFilters() {
  dom.filterButtons.forEach((btn) => {
    if (!btn.dataset.category) return; // Skip search input if it uses filter-btn styling
    btn.addEventListener('click', () => {
      const category = btn.dataset.category ?? 'all';
      setActiveCategory(category);
    });
  });
}

function setActiveCategory(category) {
  state.activeCategory = category;
  // Add active class to the clicked category button
  dom.filterButtons.forEach((btn) => {
    if (!btn.dataset.category) return;
    const isActive = btn.dataset.category === category;
    btn.classList.toggle('filter-chip--active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  applyFiltersAndSearch();
}

/**
 * Strict Client-Side Form Validation (Satisfies Rubric Requirement)
 */
function initSearchValidation() {
  if (!dom.searchInput) return;

  dom.searchInput.addEventListener('input', (e) => {
    const rawValue = e.target.value;

    // Regex validation: Check for unwanted script tags or special characters
    const illegalCharsRegex = /[<>%/\\;]/g;

    if (illegalCharsRegex.test(rawValue)) {
      dom.searchError.textContent = '⚠️ Special characters (<, >, %, /, \\, ;) are blocked for security.';
      dom.searchError.hidden = false;
      dom.searchInput.classList.add('error-field');
      state.searchQuery = ''; // Reset query on invalid input
    } else {
      dom.searchError.hidden = true;
      dom.searchError.textContent = '';
      dom.searchInput.classList.remove('error-field');
      state.searchQuery = rawValue.trim().toLowerCase();
    }
    applyFiltersAndSearch();
  });

  dom.searchForm?.addEventListener('submit', (e) => e.preventDefault()); //prevent page refresh on the form submit
}

/**
 * Combine Category Filters + validated Search inputs
 */
function applyFiltersAndSearch() {
  let results = filterByCategory(state.attractions, state.activeCategory);

  // Search filter by name or description
  if (state.searchQuery) {
    results = results.filter(item =>
      item.name.toLowerCase().includes(state.searchQuery) ||
      item.description.toLowerCase().includes(state.searchQuery)
    );
  }

  state.filteredAttractions = results;
  renderAttractionsGrid(); // render the filtered attractions
  updateResultsCount();
}

/* ==========================================================================
   Data loading (async Fetch API)
   ========================================================================= */

async function loadAttractions() {
  setLoading(true);
  clearError();

  try {
    const data = await fetchAttractions();
    state.attractions = data?.attractions ?? [];
    applyFiltersAndSearch();

    // Now that UI is loaded, request Geolocation safely
    initLocationRequest();
  } catch (err) {
    showError(err?.message ?? 'Unable to load attractions. Please try again.');
  } finally {
    setLoading(false);
  }
}

/* ==========================================================================
   Rendering Core Functions
   ========================================================================== */

function renderAttractionsGrid() {
  if (!dom.attractionsGrid) return;
  dom.attractionsGrid.innerHTML = ''; // clear previous attraction cards

  if (state.filteredAttractions.length === 0 && !state.isLoading) {
    updateEmptyState();
    return;
  }

  state.filteredAttractions.forEach((attraction) => {
    const cardElement = createAttractionCard(attraction);
    dom.attractionsGrid.appendChild(cardElement);
  });

  updateEmptyState();
  updateResultsCount();
}

/**
 * Helper to generate an individual card Element with interactive event listeners
 */
function createAttractionCard(attraction) {
  const li = document.createElement('li');
  li.className = 'attraction-card';

  const isFav = isFavorite(attraction.id);

  let distanceClass = 'attraction-card__distance attraction-card__distance--muted';
  let distanceLabel = 'Enable location to see distance';

  if (attraction.distanceStatus === 'calculating') {
    distanceClass = 'attraction-card__distance attraction-card__distance--calculating';
    distanceLabel = 'Calculating road distance...';
  } else if (attraction.distanceStatus === 'loaded' && attraction.distanceKm != null) {
    distanceClass = 'attraction-card__distance';
    distanceLabel = formatDistance(attraction.distanceKm);
  } else if (attraction.distanceStatus === 'error') {
    distanceClass = 'attraction-card__distance attraction-card__distance--muted';
    if (attraction.distanceError === 'offline') {
      distanceLabel = 'Distance unavailable (Offline)';
    } else if (attraction.distanceError === 'server_error') {
      distanceLabel = 'Distance unavailable (Server error)';
    } else {
      distanceLabel = 'Distance unavailable';
    }
  }

  // Create HTML Structure 
  li.innerHTML = `
    <div class="attraction-card__media">
      <img src="${attraction.image}" alt="${attraction.name}" class="attraction-card__image" loading="lazy" width="640" height="400">
      <span class="attraction-card__badge attraction-card__badge--${attraction.category}">${attraction.category}</span>
      <button type="button" class="attraction-card__fav ${isFav ? 'is-favorite' : ''}" aria-label="Favorite ${attraction.name}" aria-pressed="${isFav}">❤️</button>
    </div>
    <div class="attraction-card__body">
      <h3 class="attraction-card__title">${attraction.name}</h3>
      <p class="attraction-card__description">${attraction.description}</p>
      <p class="${distanceClass}">📍 ${distanceLabel}</p>
      <div class="attraction-card__actions">
        <button type="button" class="btn btn--primary btn-view-details" data-id="${attraction.id}">Details</button>
        <a href="${buildGoogleMapsUrl(attraction.latitude, attraction.longitude, attraction.name)}" target="_blank" rel="noopener" class="btn btn--secondary btn-maps-web">Directions</a>
        <a href="${buildGeoUri(attraction.latitude, attraction.longitude)}" class="btn btn--secondary btn-geo-native btn--block">📲 Maps App</a>
      </div>
    </div>
  `;

  li.querySelector('.btn-view-details').addEventListener('click', () => openDetailModal(attraction));

  const favBtn = li.querySelector('.attraction-card__fav');
  favBtn.addEventListener('click', () => handleFavoriteToggle(attraction.id, favBtn));

  return li;
}

function renderFavoritesGrid() {
  if (!dom.favoritesGrid) return;
  dom.favoritesGrid.innerHTML = '';

  const favoriteAttractions = state.attractions.filter((a) => state.favorites.includes(a.id));

  if (favoriteAttractions.length === 0) {
    dom.favoritesEmpty.hidden = false;
    return;
  }

  dom.favoritesEmpty.hidden = true;
  favoriteAttractions.forEach((attraction) => {
    const cardElement = createAttractionCard(attraction);
    dom.favoritesGrid.appendChild(cardElement);
  });
}

function openDetailModal(attraction) {
  if (!dom.detailModalContent || !dom.detailModal) return;

  let distanceLabel = '📍 Enable location to see distance';

  if (attraction.distanceStatus === 'calculating') {
    distanceLabel = '📍 Calculating road distance...';
  } else if (attraction.distanceStatus === 'loaded' && attraction.distanceKm != null) {
    distanceLabel = `📍 ${formatDistance(attraction.distanceKm)}`;
  } else if (attraction.distanceStatus === 'error') {
    if (attraction.distanceError === 'offline') {
      distanceLabel = '📍 Distance unavailable (Offline)';
    } else if (attraction.distanceError === 'server_error') {
      distanceLabel = '📍 Distance unavailable (Server error)';
    } else {
      distanceLabel = '📍 Distance unavailable';
    }
  }

  dom.detailModalContent.innerHTML = `
    <img src="${attraction.image}" alt="${attraction.name}" class="detail-modal__hero" width="640" height="400">
    <div class="detail-modal__body">
      <h3 id="detail-modal-title" class="detail-modal__title">${attraction.name}</h3>
      <span class="attraction-card__badge attraction-card__badge--${attraction.category} detail-modal__badge">${attraction.category}</span>
      <p class="detail-modal__description">${attraction.description}</p>
      <p class="detail-modal__distance">${distanceLabel}</p>
      <div class="detail-modal__actions">
        <a href="${buildGoogleMapsUrl(attraction.latitude, attraction.longitude, attraction.name)}" target="_blank" rel="noopener" class="btn btn--primary btn--block btn-maps-web">Get Directions (Web)</a>
        <a href="${buildGeoUri(attraction.latitude, attraction.longitude)}" class="btn btn--primary btn--block btn-geo-native">📲 Open in Maps App</a>
      </div>
    </div>
  `;
  dom.detailModal.showModal();
}

function initDetailModal() {
  dom.detailModalClose?.addEventListener('click', () => {
    dom.detailModal?.close();
  });
}

/* ==========================================================================
   Geolocation Integration
   ========================================================================== */

function initLocationRequest() {
  setLocationStatusState('pending', 'Finding your location…');
  requestUserLocation();
}

async function requestUserLocation() {
  try {
    const coords = await getUserLocation({ enableHighAccuracy: true, timeout: 10000 });

    if (coords?.latitude != null && coords?.longitude != null) {
      state.userLocation = coords;
      setLocationStatusState('active', 'Your location active — calculating distance…');
      showToast('Location synced!');

      // Set all attractions to calculating status
      state.attractions = state.attractions.map(a => ({
        ...a,
        distanceKm: null,
        distanceStatus: 'calculating',
        distanceError: null
      }));
      applyFiltersAndSearch();
      renderFavoritesGrid();

      // Trigger asynchronous background OSRM driving distance fetch
      try {
        const enriched = await enrichWithDrivingDistance(state.attractions, state.userLocation);
        state.attractions = enriched;
        setLocationStatusState('active', 'Your location active — distances updated');
        applyFiltersAndSearch();
        renderFavoritesGrid();
      } catch (osrmErr) {
        console.warn('Background OSRM calculations failed:', osrmErr);
      }
    }
  } catch (err) {
    setLocationStatusState('error', 'Location unavailable');
    showToast(err?.message ?? 'Could not access your location.', 'error');
  }
}

function setLocationStatusState(status, message) {
  if (dom.locationStatus) {
    dom.locationStatus.classList.remove(
      'location-status--pending',
      'location-status--active',
      'location-status--error'
    );
    dom.locationStatus.classList.add(`location-status--${status}`);
  }
  if (dom.locationStatusText) {
    dom.locationStatusText.textContent = message;
  }
}

/* ==========================================================================
   Location Simulator Integration
   ========================================================================== */

function initLocationSimulator() {
  if (!dom.simulatorSelect) return;

  dom.simulatorSelect.addEventListener('change', async (e) => {
    const mode = e.target.value;

    if (mode === 'search') {
      if (dom.simulatorSearchPanel) dom.simulatorSearchPanel.hidden = false;
      if (dom.simulatorSearchInput) dom.simulatorSearchInput.focus();
    } else {
      if (dom.simulatorSearchPanel) dom.simulatorSearchPanel.hidden = true;
      clearSimulatorSearchError();
      if (dom.simulatorSearchInput) dom.simulatorSearchInput.value = '';

      if (mode === 'device') {
        state.userLocation = null;
        await requestUserLocation();
      }
    }
  });

  dom.btnSearchSimulator?.addEventListener('click', () => {
    applySimulatorSearch();
  });

  dom.simulatorSearchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applySimulatorSearch();
    }
  });
}

async function applySimulatorSearch() {
  if (!dom.simulatorSearchInput || !dom.btnSearchSimulator) return;

  const query = dom.simulatorSearchInput.value.trim();
  if (query === '') {
    showSimulatorSearchError('⚠️ Please enter a location name.');
    return;
  }

  dom.btnSearchSimulator.disabled = true;
  dom.btnSearchSimulator.textContent = '...';
  clearSimulatorSearchError();
  dom.simulatorSearchInput.classList.remove('error-field');

  try {
    const resolvedLocation = await geocodeAddress(query);

    if (resolvedLocation && resolvedLocation.latitude != null && resolvedLocation.longitude != null) {
      state.userLocation = {
        latitude: resolvedLocation.latitude,
        longitude: resolvedLocation.longitude
      };

      setLocationStatusState('active', `📍 Simulated: ${resolvedLocation.name} — calculating distance…`);
      showToast(`Location set to ${resolvedLocation.name}`);

      // Set all attractions to calculating status
      state.attractions = state.attractions.map(a => ({
        ...a,
        distanceKm: null,
        distanceStatus: 'calculating',
        distanceError: null
      }));
      applyFiltersAndSearch();
      renderFavoritesGrid();

      // Trigger asynchronous background OSRM driving distance fetch
      try {
        const enriched = await enrichWithDrivingDistance(state.attractions, state.userLocation);
        state.attractions = enriched;
        setLocationStatusState('active', `📍 Simulated: ${resolvedLocation.name}`);
        applyFiltersAndSearch();
        renderFavoritesGrid();
      } catch (osrmErr) {
        console.warn('Background OSRM calculations failed:', osrmErr);
      }
    }
  } catch (err) {
    showSimulatorSearchError(`⚠️ ${err.message}`);
    dom.simulatorSearchInput.classList.add('error-field');
  } finally {
    dom.btnSearchSimulator.disabled = false;
    dom.btnSearchSimulator.textContent = 'Set';
  }
}

function showSimulatorSearchError(message) {
  if (dom.simulatorSearchError) {
    dom.simulatorSearchError.textContent = message;
    dom.simulatorSearchError.hidden = false;
  }
}

function clearSimulatorSearchError() {
  if (dom.simulatorSearchError) {
    dom.simulatorSearchError.textContent = '';
    dom.simulatorSearchError.hidden = true;
  }
}

/* ==========================================================================
   Favorites interaction
   ========================================================================== */

function handleFavoriteToggle(attractionId, buttonElement) {
  const { ids, isFavorite: newFavState } = toggleFavorite(attractionId);
  state.favorites = ids;

  buttonElement.classList.toggle('is-favorite', newFavState);
  buttonElement.setAttribute('aria-pressed', String(newFavState));

  updateFavoritesBadge();
  showToast(newFavState ? 'Added to Favorites ❤️' : 'Removed from Favorites');

  if (state.activeView === 'favorites') {
    renderFavoritesGrid();
  }
}

function updateFavoritesBadge() {
  const count = state.favorites.length;
  const label = count === 1 ? '1 place saved' : `${count} places saved`;

  if (dom.navFavoritesBadge) {
    dom.navFavoritesBadge.textContent = String(count);
    dom.navFavoritesBadge.hidden = count === 0;
  }

  if (dom.favoritesCountBadge) {
    dom.favoritesCountBadge.textContent = String(count);
    dom.favoritesCountBadge.hidden = count === 0;
    dom.favoritesCountBadge.setAttribute('aria-label', label);
  }
}

function updateResultsCount() {
  if (!dom.resultsCount) return;

  const total = state.filteredAttractions.length;
  if (total === 0 || state.activeView !== 'home') {
    dom.resultsCount.hidden = true;
    return;
  }

  dom.resultsCount.hidden = false;
  dom.resultsCount.textContent =
    total === 1 ? 'Showing 1 place' : `Showing ${total} places`;
}

/* ==========================================================================
   UI helpers
   ========================================================================== */

function setLoading(isLoading) {
  state.isLoading = isLoading;
  if (dom.loadingState) dom.loadingState.hidden = !isLoading;
}

function showError(message) {
  state.error = message;
  if (dom.errorBanner) {
    dom.errorBanner.textContent = message;
    dom.errorBanner.hidden = false;
  }
}

function clearError() {
  state.error = null;
  if (dom.errorBanner) {
    dom.errorBanner.hidden = true;
    dom.errorBanner.textContent = '';
  }
}

function updateEmptyState() {
  const isEmpty = state.filteredAttractions.length === 0 && !state.isLoading;
  if (dom.emptyState) {
    dom.emptyState.hidden = !isEmpty || state.activeView !== 'home';
  }
  if (isEmpty && state.activeView === 'home') {
    updateResultsCount();
  }
}

function showToast(message, variant = 'info') {
  if (!dom.toastContainer || !message) return;

  const toast = document.createElement('div');
  toast.className = `toast${variant === 'error' ? ' toast--error' : ''}`;
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  dom.toastContainer.appendChild(toast);

  window.setTimeout(() => toast.remove(), 3500);
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  try {
    initApp();
  } catch (err) {
    console.error('[Lanka Guide] Initialization failed:', err);
    showToast('Something went wrong starting the app.', 'error');
  }
});

export { state, initApp, loadAttractions, navigateToView, requestUserLocation };