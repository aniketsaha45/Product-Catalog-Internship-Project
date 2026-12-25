const CSV_PATH = "practice-data.csv";

const gridEl = document.getElementById("catalogGrid");
const statusEl = document.getElementById("statusText");
const searchEl = document.getElementById("searchInput");
const categoryEl = document.getElementById("categoryFilter");

let products = [];

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line, idx) => {
    const cols = line.split(",").map((c) => c.trim());
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });

    const price = Number(row.price);
    const stock = Number(row.stock);

    return {
      product_id: row.product_id || `ROW-${idx + 1}`,
      name: row.name || "Unnamed Product",
      category: row.category || "Uncategorized",
      price: Number.isFinite(price) ? price : null,
      stock: Number.isFinite(stock) ? stock : null,
    };
  });
}

function populateCategories(items) {
  const categories = [...new Set(items.map((p) => p.category))].sort();
  categoryEl.innerHTML = `<option value="ALL">All Categories</option>`;
  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categoryEl.appendChild(opt);
  });
}

function render() {
  const q = searchEl.value.trim().toLowerCase();
  const cat = categoryEl.value;

  const filtered = products.filter((p) => {
    const matchesCat = cat === "ALL" || p.category === cat;
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.product_id.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  statusEl.textContent = `Showing ${filtered.length} of ${products.length} items`;

  if (!filtered.length) {
    gridEl.innerHTML = `<p>No matching products found.</p>`;
    return;
  }

  gridEl.innerHTML = filtered
    .map((p) => {
      const priceLabel = p.price !== null ? `₹${p.price}` : "Price N/A";
      const stockLabel =
        p.stock === null
          ? "Stock N/A"
          : p.stock > 0
          ? `In stock: ${p.stock}`
          : `<span class="out-of-stock">Out of stock</span>`;

      return `
        <article class="card">
          <div class="card-id">${p.product_id}</div>
          <h2 class="card-title">${p.name}</h2>
          <span class="badge">${p.category}</span>
          <div class="meta">
            <span>${priceLabel}</span>
            <span>${stockLabel}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

async function init() {
  try {
    const res = await fetch(CSV_PATH);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const csvText = await res.text();
    products = parseCSV(csvText);
    populateCategories(products);
    render();
  } catch (err) {
    statusEl.textContent =
      "CSV load failed. Run a local server (e.g., Live Server or python -m http.server) instead of opening file:// directly.";
    console.error(err);
  }
}

searchEl.addEventListener("input", render);
categoryEl.addEventListener("change", render);
init();