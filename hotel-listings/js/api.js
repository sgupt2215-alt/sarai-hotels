/**
 * api.js
 * Thin wrapper around the Demo Hotels API.
 * Docs: https://demohotelsapi.pythonanywhere.com/
 * Endpoint: https://demohotelsapi.pythonanywhere.com/hotels/
 *
 * Kept deliberately small and framework-free: one job (fetch + normalise),
 * so app.js never has to know about the raw API shape.
 */
const HotelAPI = (() => {
  const BASE_URL = "https://demohotelsapi.pythonanywhere.com/hotels/";

  /**
   * Normalise one raw API record into the shape the UI uses.
   * The API returns price as a string ("8531.24"), so we convert it once here.
   */
  function normalise(raw) {
    return {
      id: raw.id,
      name: raw.name || "Untitled stay",
      price: Number.parseFloat(raw.price) || 0,
      thumbnail: raw.thumbnail || "",
      rating: typeof raw.rating === "number" ? raw.rating : 0,
      location: raw.location || "Unknown",
      description: raw.description || "",
      photos: Array.isArray(raw.photos) && raw.photos.length ? raw.photos : (raw.thumbnail ? [raw.thumbnail] : []),
    };
  }

  /**
   * Fetch the full hotel list.
   * Throws a descriptive Error on network failure or an unexpected payload,
   * so the UI layer can show a proper error state instead of failing silently.
   */
  async function fetchHotels() {
    let response;
    try {
      response = await fetch(BASE_URL, { headers: { Accept: "application/json" } });
    } catch (networkErr) {
      throw new Error("Could not reach the hotel directory. Check your connection and try again.");
    }

    if (!response.ok) {
      throw new Error(`Hotel directory responded with status ${response.status}.`);
    }

    const payload = await response.json();

    if (!payload || payload.status !== 200 || !Array.isArray(payload.data)) {
      throw new Error(payload && payload.message ? payload.message : "Unexpected response from the hotel directory.");
    }

    return payload.data.map(normalise);
  }

  return { fetchHotels, BASE_URL };
})();
