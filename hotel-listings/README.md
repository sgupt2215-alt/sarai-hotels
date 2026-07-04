# Sarai — Hotel Listing Website

A responsive, interactive hotel directory built on top of the public
[Demo Hotels API](https://demohotelsapi.pythonanywhere.com/) (`GET /hotels/`).

## Folder structure

```
hotel-listings/
├── index.html          # Page structure (hero, filters, grid, modal)
├── css/
│   └── styles.css      # Design tokens + all styling, mobile-responsive
├── js/
│   ├── api.js           # API integration layer (fetch + normalise)
│   └── app.js            # State, rendering, filtering, modal, favourites
└── README.md
```

## Running it

No build step is required — it's plain HTML/CSS/JS. Just open `index.html`
in a browser, or serve the folder with any static server, e.g.:

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Features

- **Live data** — all 500 hotels are fetched from the Demo Hotels API on load;
  price strings are parsed, and missing fields are defaulted defensively.
- **Search** — by hotel name or city.
- **Filters** — by city (chips generated from the live data), maximum price
  (range slider bounded to the actual min/max in the dataset), and minimum
  rating.
- **Sort** — recommended, price (asc/desc), rating, or name.
- **Favourites** — heart icon on each card and in the detail modal, persisted
  in `localStorage`, with a "Saved" filter.
- **Detail modal** — full description, rating, price, and a photo gallery
  (arrow keys, prev/next buttons, thumbnail strip).
- **Pagination** — results load 12 at a time via "Show more stays" to keep
  the initial render fast across 500 records.
- **Loading & error states** — skeleton cards while fetching, a retry button
  if the API call fails, and an empty state when filters match nothing.
- **Responsive layout** — single-column on mobile, the hero photo marquee
  hides below 900px, and the modal stacks vertically on small screens.
- **Accessibility basics** — semantic landmarks, visible focus states,
  keyboard-operable cards and modal, `aria-live` result counts, and
  `prefers-reduced-motion` support.

## API notes

- Endpoint used: `https://demohotelsapi.pythonanywhere.com/hotels/`
- The API returns `price` as a string, which `api.js` converts to a number.
- `photos` is used for the modal gallery; `thumbnail` is used for card
  images and as a gallery fallback if `photos` is ever empty.
