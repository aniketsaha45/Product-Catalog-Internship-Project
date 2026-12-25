# Responsive Catalog

## Overview
Renders product cards from `data/practice-data.csv` using HTML, CSS Grid, and vanilla JavaScript.

## Assumptions & Decisions
- Missing or non-numeric `price`/`stock` values are safely shown as `N/A` instead of crashing rendering.
- Filtering runs client-side by category and search text (`product_id` / `name`).

## Limitations
- Simple CSV splitting assumes no quoted commas inside values.
- Requires a local HTTP server due to browser `fetch()` restrictions on `file://`.

## Validation Cases
1. Valid CSV rows render all cards with category filter options.
2. Search & category filters narrow displayed results accurately.
3. Missing/zero stock values render without breaking layout.