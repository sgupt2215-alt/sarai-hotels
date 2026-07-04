/**
 * app.js
 * UI state, rendering and interaction logic for the Sarai hotel directory.
 * Depends on HotelAPI from api.js.
 */
(function () {
  "use strict";

  const PAGE_SIZE = 12;
  const FAVORITES_KEY = "sarai:favorites";
  const RUPEE = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

  /** @type {{hotels: Array, filtered: Array, visibleCount: number, favorites: Set<number>, currentModalHotel: Object|null, currentPhotoIndex: number}} */
  const state = {
    hotels: [],
    filtered: [],
    visibleCount: PAGE_SIZE,
    favorites: loadFavorites(),
    filters: {
      query: "",
      location: "All",
      maxPrice: null,
      minRating: 0,
      sort: "recommended",
      favoritesOnly: false,
    },
    currentModalHotel: null,
    currentPhotoIndex: 0,
  };

  // ---- DOM refs -----------------------------------------------------------
  const el = {
    heroEyebrow: document.getElementById("heroEyebrow"),
    statCount: document.getElementById("statCount"),
    statCities: document.getElementById("statCities"),
    statFrom: document.getElementById("statFrom"),
    marqueeCol1: document.getElementById("marqueeCol1"),
    marqueeCol2: document.getElementById("marqueeCol2"),

    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),

    locationChips: document.getElementById("locationChips"),
    priceRange: document.getElementById("priceRange"),
    priceValue: document.getElementById("priceValue"),
    ratingSegmented: document.getElementById("ratingSegmented"),
    sortSelect: document.getElementById("sortSelect"),
    favoritesToggle: document.getElementById("favoritesToggle"),
    favCount: document.getElementById("favCount"),
    resetFilters: document.getElementById("resetFilters"),
    navFavorites: document.getElementById("navFavorites"),

    resultsCount: document.getElementById("resultsCount"),
    grid: document.getElementById("hotelGrid"),
    emptyState: document.getElementById("emptyState"),
    errorState: document.getElementById("errorState"),
    retryBtn: document.getElementById("retryBtn"),
    loadMoreBtn: document.getElementById("loadMoreBtn"),

    modalBackdrop: document.getElementById("modalBackdrop"),
    modalClose: document.getElementById("modalClose"),
    galleryMain: document.getElementById("galleryMain"),
    galleryPrev: document.getElementById("galleryPrev"),
    galleryNext: document.getElementById("galleryNext"),
    galleryThumbs: document.getElementById("galleryThumbs"),
    modalName: document.getElementById("modalName"),
    modalHeart: document.getElementById("modalHeart"),
    modalLocation: document.getElementById("modalLocation"),
    modalRating: document.getElementById("modalRating"),
    modalPrice: document.getElementById("modalPrice"),
    modalDesc: document.getElementById("modalDesc"),
    bookBtn: document.getElementById("bookBtn"),

    toast: document.getElementById("toast"),
  };

  // ---- Favourites (persisted in localStorage) ------------------------------
  function loadFavorites() {
    try {
      const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw : []);
    } catch {
      return new Set();
    }
  }
  function saveFavorites() {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(state.favorites)));
  }
  function toggleFavorite(id) {
    if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    saveFavorites();
    el.favCount.textContent = state.favorites.size;
  }

  // ---- Helpers --------------------------------------------------------------
  function debounce(fn, wait) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function formatPrice(n) {
    return `₹${RUPEE.format(Math.round(n))}`;
  }

  function truncate(text, max) {
    if (text.length <= max) return text;
    return text.slice(0, max).trim() + "…";
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => (el.toast.hidden = true), 2200);
  }

  // ---- Loading skeletons ------------------------------------------------
  function renderSkeletons(count) {
    el.grid.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const card = document.createElement("div");
      card.className = "card skeleton";
      card.innerHTML = `
        <div class="card-media"></div>
        <div class="card-body">
          <div class="skel-line" style="width:70%"></div>
          <div class="skel-line" style="width:45%"></div>
          <div class="skel-line" style="width:90%"></div>
        </div>`;
      el.grid.appendChild(card);
    }
  }

  // ---- Init ---------------------------------------------------------------
  async function init() {
    bindStaticEvents();
    renderSkeletons(8);
    el.favCount.textContent = state.favorites.size;

    try {
      const hotels = await HotelAPI.fetchHotels();
      state.hotels = hotels;
      onHotelsLoaded();
    } catch (err) {
      showErrorState(err.message);
    }
  }

  function showErrorState(message) {
    el.grid.innerHTML = "";
    el.errorState.hidden = false;
    el.heroEyebrow.textContent = "Directory unavailable";
    console.error("[Sarai] Failed to load hotels:", message);
  }

  function onHotelsLoaded() {
    el.errorState.hidden = true;

    const count = state.hotels.length;
    const cities = new Set(state.hotels.map((h) => h.location));
    const prices = state.hotels.map((h) => h.price);
    const minPrice = Math.floor(Math.min(...prices) / 100) * 100;
    const maxPrice = Math.ceil(Math.max(...prices) / 100) * 100;

    el.heroEyebrow.textContent = `${count} stays · ${cities.size} cities`;
    el.statCount.textContent = count;
    el.statCities.textContent = cities.size;
    el.statFrom.textContent = formatPrice(Math.min(...prices));

    // Price slider
    el.priceRange.min = minPrice;
    el.priceRange.max = maxPrice;
    el.priceRange.step = 100;
    el.priceRange.value = maxPrice;
    state.filters.maxPrice = maxPrice;
    el.priceValue.textContent = formatPrice(maxPrice);

    renderLocationChips(cities);
    populateMarquee();
    applyFilters();
  }

  function renderLocationChips(citySet) {
    const cities = Array.from(citySet).sort();
    const frag = document.createDocumentFragment();

    const makeChip = (label, isAll) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (isAll ? " active" : "");
      btn.textContent = label;
      btn.dataset.location = label;
      btn.addEventListener("click", () => {
        state.filters.location = label;
        el.locationChips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
        applyFilters();
      });
      return btn;
    };

    frag.appendChild(makeChip("All", true));
    cities.forEach((city) => frag.appendChild(makeChip(city, false)));
    el.locationChips.innerHTML = "";
    el.locationChips.appendChild(frag);
  }

  function populateMarquee() {
    const pool = state.hotels.filter((h) => h.thumbnail).map((h) => h.thumbnail);
    if (!pool.length) return;
    const shuffled = pool.slice().sort(() => Math.random() - 0.5);
    const half = Math.ceil(shuffled.length / 2);
    const colA = shuffled.slice(0, half).slice(0, 8);
    const colB = shuffled.slice(half).slice(0, 8);

    const buildColumn = (urls) => {
      // duplicate the list once so the CSS scroll loop is seamless
      const doubled = urls.concat(urls);
      return doubled
        .map((url) => `<img src="${url}" alt="" loading="lazy" />`)
        .join("");
    };

    el.marqueeCol1.innerHTML = buildColumn(colA.length ? colA : shuffled.slice(0, 6));
    el.marqueeCol2.innerHTML = buildColumn(colB.length ? colB : shuffled.slice(0, 6));
  }

  // ---- Filtering & sorting --------------------------------------------------
  function applyFilters() {
    let list = state.hotels.slice();
    const f = state.filters;

    if (f.query) {
      const q = f.query.toLowerCase();
      list = list.filter((h) => h.name.toLowerCase().includes(q) || h.location.toLowerCase().includes(q));
    }
    if (f.location && f.location !== "All") {
      list = list.filter((h) => h.location === f.location);
    }
    if (f.maxPrice != null) {
      list = list.filter((h) => h.price <= f.maxPrice);
    }
    if (f.minRating) {
      list = list.filter((h) => h.rating >= f.minRating);
    }
    if (f.favoritesOnly) {
      list = list.filter((h) => state.favorites.has(h.id));
    }

    switch (f.sort) {
      case "price-asc":
        list.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        list.sort((a, b) => b.price - a.price);
        break;
      case "rating-desc":
        list.sort((a, b) => b.rating - a.rating);
        break;
      case "name-asc":
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      default:
        list.sort((a, b) => a.id - b.id);
    }

    state.filtered = list;
    state.visibleCount = PAGE_SIZE;
    renderResults();
  }

  // ---- Rendering results ----------------------------------------------------
  function renderResults() {
    const total = state.filtered.length;
    const visible = state.filtered.slice(0, state.visibleCount);

    el.resultsCount.textContent = total
      ? `Showing ${visible.length} of ${total} stay${total === 1 ? "" : "s"}`
      : "";
    el.emptyState.hidden = total !== 0;
    el.grid.innerHTML = "";

    visible.forEach((hotel) => el.grid.appendChild(buildCard(hotel)));

    el.loadMoreBtn.hidden = state.visibleCount >= total;
  }

  function buildCard(hotel) {
    const card = document.createElement("article");
    card.className = "card";
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `View details for ${hotel.name}`);

    const isFav = state.favorites.has(hotel.id);

    card.innerHTML = `
      <div class="card-media">
        <img src="${hotel.thumbnail}" alt="${escapeHtml(hotel.name)}" loading="lazy" />
        <button type="button" class="card-heart${isFav ? " active" : ""}" aria-label="${isFav ? "Remove from saved" : "Save this stay"}" aria-pressed="${isFav}"></button>
      </div>
      <div class="card-body">
        <div class="card-top">
          <h3 class="card-name">${escapeHtml(hotel.name)}</h3>
          <span class="card-rating"><span class="star">&#9733;</span>${hotel.rating.toFixed(1)}</span>
        </div>
        <p class="card-location">&#128205; ${escapeHtml(hotel.location)}</p>
        <p class="card-desc">${escapeHtml(truncate(hotel.description, 110))}</p>
        <div class="card-bottom">
          <span class="price-tag">${formatPrice(hotel.price)}<small>per night</small></span>
          <button type="button" class="card-cta">View details</button>
        </div>
      </div>`;

    const heartBtn = card.querySelector(".card-heart");
    heartBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(hotel.id);
      heartBtn.classList.toggle("active");
      heartBtn.setAttribute("aria-pressed", heartBtn.classList.contains("active"));
      if (state.filters.favoritesOnly) applyFilters();
    });

    const open = () => openModal(hotel);
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open();
      }
    });

    return card;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ---- Modal ------------------------------------------------------------
  function openModal(hotel) {
    state.currentModalHotel = hotel;
    state.currentPhotoIndex = 0;

    el.modalName.textContent = hotel.name;
    el.modalLocation.textContent = `📍 ${hotel.location}`;
    el.modalRating.innerHTML = `★ ${hotel.rating.toFixed(1)} / 5`;
    el.modalPrice.textContent = `${formatPrice(hotel.price)} / night`;
    el.modalDesc.textContent = hotel.description;

    const isFav = state.favorites.has(hotel.id);
    el.modalHeart.classList.toggle("active", isFav);
    el.modalHeart.innerHTML = isFav ? "&#9829;" : "&#9825;";

    renderGallery(hotel);

    el.modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    el.modalClose.focus();
  }

  function renderGallery(hotel) {
    const photos = hotel.photos.length ? hotel.photos : [hotel.thumbnail];
    el.galleryThumbs.innerHTML = "";
    photos.forEach((url, idx) => {
      const img = document.createElement("img");
      img.src = url;
      img.alt = `${hotel.name} photo ${idx + 1}`;
      img.loading = "lazy";
      if (idx === 0) img.classList.add("active");
      img.addEventListener("click", () => setPhotoIndex(idx));
      el.galleryThumbs.appendChild(img);
    });
    setPhotoIndex(0);
  }

  function setPhotoIndex(idx) {
    const hotel = state.currentModalHotel;
    if (!hotel) return;
    const photos = hotel.photos.length ? hotel.photos : [hotel.thumbnail];
    const total = photos.length;
    state.currentPhotoIndex = ((idx % total) + total) % total;

    el.galleryMain.src = photos[state.currentPhotoIndex];
    el.galleryMain.alt = `${hotel.name} photo ${state.currentPhotoIndex + 1} of ${total}`;

    el.galleryThumbs.querySelectorAll("img").forEach((img, i) => {
      img.classList.toggle("active", i === state.currentPhotoIndex);
    });
  }

  function closeModal() {
    el.modalBackdrop.hidden = true;
    document.body.style.overflow = "";
    state.currentModalHotel = null;
  }

  // ---- Static event bindings ------------------------------------------------
  function bindStaticEvents() {
    el.searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      state.filters.query = el.searchInput.value.trim();
      applyFilters();
    });
    el.searchInput.addEventListener(
      "input",
      debounce(() => {
        state.filters.query = el.searchInput.value.trim();
        applyFilters();
      }, 220)
    );

    el.priceRange.addEventListener("input", () => {
      state.filters.maxPrice = Number(el.priceRange.value);
      el.priceValue.textContent = formatPrice(state.filters.maxPrice);
    });
    el.priceRange.addEventListener("change", applyFilters);

    el.ratingSegmented.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-rating]");
      if (!btn) return;
      state.filters.minRating = Number(btn.dataset.rating);
      el.ratingSegmented.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      applyFilters();
    });

    el.sortSelect.addEventListener("change", () => {
      state.filters.sort = el.sortSelect.value;
      applyFilters();
    });

    const toggleFavOnly = () => {
      state.filters.favoritesOnly = !state.filters.favoritesOnly;
      el.favoritesToggle.classList.toggle("active", state.filters.favoritesOnly);
      if (state.filters.favoritesOnly && state.favorites.size === 0) {
        showToast("You haven't saved any stays yet.");
      }
      applyFilters();
    };
    el.favoritesToggle.addEventListener("click", toggleFavOnly);
    el.navFavorites.addEventListener("click", (e) => {
      e.preventDefault();
      document.querySelector(".filters").scrollIntoView({ behavior: "smooth" });
      if (!state.filters.favoritesOnly) toggleFavOnly();
    });

    el.resetFilters.addEventListener("click", () => {
      state.filters.query = "";
      state.filters.location = "All";
      state.filters.minRating = 0;
      state.filters.favoritesOnly = false;
      state.filters.sort = "recommended";
      el.searchInput.value = "";
      el.sortSelect.value = "recommended";
      el.favoritesToggle.classList.remove("active");
      el.locationChips.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.location === "All"));
      el.ratingSegmented.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.rating === "0"));
      if (el.priceRange.max) {
        el.priceRange.value = el.priceRange.max;
        state.filters.maxPrice = Number(el.priceRange.max);
        el.priceValue.textContent = formatPrice(state.filters.maxPrice);
      }
      applyFilters();
    });

    el.loadMoreBtn.addEventListener("click", () => {
      state.visibleCount += PAGE_SIZE;
      renderResults();
    });

    el.retryBtn.addEventListener("click", () => {
      el.errorState.hidden = true;
      renderSkeletons(8);
      init();
    });

    // Modal controls
    el.modalClose.addEventListener("click", closeModal);
    el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (el.modalBackdrop.hidden) return;
      if (e.key === "Escape") closeModal();
      if (e.key === "ArrowRight") setPhotoIndex(state.currentPhotoIndex + 1);
      if (e.key === "ArrowLeft") setPhotoIndex(state.currentPhotoIndex - 1);
    });
    el.galleryNext.addEventListener("click", () => setPhotoIndex(state.currentPhotoIndex + 1));
    el.galleryPrev.addEventListener("click", () => setPhotoIndex(state.currentPhotoIndex - 1));

    el.modalHeart.addEventListener("click", () => {
      if (!state.currentModalHotel) return;
      toggleFavorite(state.currentModalHotel.id);
      const isFav = state.favorites.has(state.currentModalHotel.id);
      el.modalHeart.classList.toggle("active", isFav);
      el.modalHeart.innerHTML = isFav ? "&#9829;" : "&#9825;";
      // Keep the grid's heart icons in sync without a full re-render.
      renderResults();
    });

    el.bookBtn.addEventListener("click", () => {
      showToast(`"${state.currentModalHotel.name}" — reservation noted (demo only).`);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
