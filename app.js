const API_CANDIDATES = [
  "./data/mock-products.json",
  "./mock-products.json",
  "./practice-data.csv",
  "./data/practice-data.csv"
];

// Fallback mock JSON (যদি কোনো ফাইল না পাওয়া যায় বা offline/CORS সমস্যা হয়)
const FALLBACK_MOCK_PRODUCTS = [
  { product_id: "PRODUCT-001", product_name: "Sample C", category: "Office", price: 94, stock: 1 },
  { product_id: "PRODUCT-002", product_name: "Sample A", category: "Electronics", price: 357, stock: 1 },
  { product_id: "PRODUCT-003", product_name: "Sample C", category: "Accessories", price: 147, stock: 18 },
  { product_id: "PRODUCT-004", product_name: "Sample C", category: "Office", price: 445, stock: 20 },
  { product_id: "PRODUCT-005", product_name: "Sample B", category: "Office", price: 151, stock: 0 },
  { product_id: "PRODUCT-006", product_name: "Sample A", category: "Office", price: 353, stock: 16 }
];

// Catalog Elements
const gridEl = document.getElementById("catalogGrid");
const statusEl = document.getElementById("statusText");
const searchEl = document.getElementById("searchInput");
const categoryEl = document.getElementById("categoryFilter");

// Cart Elements (Task 2)
const cartItemsEl = document.getElementById("cartItems");
const cartCountEl = document.getElementById("cartCount");
const cartSubtotalEl = document.getElementById("cartSubtotal");
const cartMessageEl = document.getElementById("cartMessage");
const clearCartBtn = document.getElementById("clearCartBtn");

let products = [];
let cart = [];

const formatINR = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

function normalizeProduct(raw, index = 0) {
  const id = String(raw.product_id ?? raw.id ?? `PRODUCT-${String(index + 1).padStart(3, "0")}`).trim();
  const name = String(raw.product_name ?? raw.name ?? raw.title ?? "Unnamed Product").trim();
  const category = String(raw.category ?? "Uncategorized").trim();
  const priceNum = Number(raw.price);
  const stockNum = Number(raw.stock);

  return {
    product_id: id || `PRODUCT-${index + 1}`,
    product_name: name || "Unnamed Product",
    category: category || "Uncategorized",
    price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0,
    stock: Number.isFinite(stockNum) && stockNum >= 0 ? Math.floor(stockNum) : 0
  };
}

function parseCSVText(text) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line, idx) => {
    const cols = line.split(",").map((c) => c.trim());
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });
    return normalizeProduct(row, idx);
  });
}

function parseJSONPayload(payload) {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.products)
      ? payload.products
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

  return list.map((item, idx) => normalizeProduct(item, idx));
}

async function fetchMockProducts() {
  let lastError = null;

  for (const url of API_CANDIDATES) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`);
      }

      const rawText = await response.text();
      if (!rawText.trim()) {
        throw new Error(`Empty response from ${url}`);
      }

      if (url.endsWith(".json")) {
        const parsed = JSON.parse(rawText);
        return { items: parseJSONPayload(parsed), source: url };
      }

      return { items: parseCSVText(rawText), source: url };
    } catch (err) {
      lastError = err;
    }
  }

  console.warn("Falling back to built-in mock data:", lastError);
  return {
    items: FALLBACK_MOCK_PRODUCTS.map((item, idx) => normalizeProduct(item, idx)),
    source: "fallback-mock"
  };
}

function populateCategories() {
  if (!categoryEl) return;
  const previous = categoryEl.value || "all";
  categoryEl.innerHTML = `<option value="all">All Categories</option>`;

  const categories = [...new Set(products.map((p) => p.category))].sort((a, b) =>
    a.localeCompare(b)
  );

  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categoryEl.appendChild(opt);
  });

  if ([...categoryEl.options].some((o) => o.value === previous)) {
    categoryEl.value = previous;
  }
}

function renderCatalog() {
  if (!gridEl) return;

  const query = (searchEl?.value || "").trim().toLowerCase();
  const selectedCat = categoryEl?.value || "all";

  const filtered = products.filter((p) => {
    const matchesQuery =
      !query ||
      p.product_name.toLowerCase().includes(query) ||
      p.product_id.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query);

    const matchesCategory = selectedCat === "all" || p.category === selectedCat;
    return matchesQuery && matchesCategory;
  });

  if (statusEl) {
    statusEl.textContent = `Showing ${filtered.length} of ${products.length} products`;
  }

  if (filtered.length === 0) {
    gridEl.innerHTML = `<p class="empty-state">No products match your filter.</p>`;
    return;
  }

  gridEl.innerHTML = filtered
    .map((p) => {
      const outOfStock = p.stock <= 0;
      return `
        <article class="card">
          <div>
            <h3>${escapeHTML(p.product_name)}</h3>
            <p class="meta">ID: ${escapeHTML(p.product_id)} | ${escapeHTML(p.category)}</p>
          </div>
          <div>
            <p class="price">${formatINR(p.price)}</p>
            <p class="stock ${outOfStock ? "out" : ""}">
              ${outOfStock ? "Out of stock" : `In stock: ${p.stock}`}
            </p>
          </div>
          <button
            class="btn-primary"
            type="button"
            ${outOfStock ? "disabled" : ""}
            onclick="addToCart('${escapeAttr(p.product_id)}')"
          >
            ${outOfStock ? "Unavailable" : "Add to Cart"}
          </button>
        </article>
      `;
    })
    .join("");
}

function setCartMessage(msg = "") {
  if (cartMessageEl) {
    cartMessageEl.textContent = msg;
  }
}

function addToCart(productId) {
  const product = products.find((p) => p.product_id === productId);
  if (!product) {
    setCartMessage("Product not found.");
    return;
  }

  if (product.stock <= 0) {
    setCartMessage(`"${product.product_name}" is out of stock.`);
    return;
  }

  const existing = cart.find((item) => item.product_id === productId);
  if (existing) {
    if (existing.quantity >= product.stock) {
      setCartMessage(
        `Limit reached: only ${product.stock} available in stock for "${product.product_name}".`
      );
      return;
    }
    existing.quantity += 1;
    setCartMessage("");
  } else {
    cart.push({
      product_id: product.product_id,
      product_name: product.product_name,
      price: product.price,
      stock: product.stock,
      quantity: 1
    });
    setCartMessage("");
  }

  renderCart();
}

function updateQuantity(productId, delta) {
  const item = cart.find((c) => c.product_id === productId);
  const product = products.find((p) => p.product_id === productId);
  if (!item) return;

  const maxStock = product ? product.stock : item.stock;
  const nextQty = item.quantity + delta;

  if (nextQty <= 0) {
    removeFromCart(productId);
    return;
  }

  if (nextQty > maxStock) {
    setCartMessage(
      `Limit reached: only ${maxStock} available in stock for "${item.product_name}".`
    );
    return;
  }

  item.quantity = nextQty;
  setCartMessage("");
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter((item) => item.product_id !== productId);
  setCartMessage("");
  renderCart();
}

function renderCart() {
  if (!cartItemsEl) return;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p class="empty-cart">Your cart is empty.</p>`;
    if (cartCountEl) cartCountEl.textContent = "0";
    if (cartSubtotalEl) cartSubtotalEl.textContent = formatINR(0);
    return;
  }

  cartItemsEl.innerHTML = cart
    .map((item) => {
      const lineTotal = item.price * item.quantity;
      return `
        <div class="cart-item">
          <div class="cart-item-header">
            <span>${escapeHTML(item.product_name)}</span>
            <span>${formatINR(lineTotal)}</span>
          </div>
          <div class="cart-item-controls">
            <div class="qty-controls">
              <button type="button" onclick="updateQuantity('${escapeAttr(item.product_id)}', -1)">-</button>
              <span>${item.quantity}</span>
              <button type="button" onclick="updateQuantity('${escapeAttr(item.product_id)}', 1)">+</button>
            </div>
            <button class="btn-danger" type="button" onclick="removeFromCart('${escapeAttr(item.product_id)}')">
              Remove
            </button>
          </div>
        </div>
      `;
    })
    .join("");

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (cartCountEl) cartCountEl.textContent = String(totalItems);
  if (cartSubtotalEl) cartSubtotalEl.textContent = formatINR(subtotal);
}

function escapeHTML(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(str) {
  return String(str).replaceAll("\\", "\\\\").replaceAll("'", "\\'");
}

if (clearCartBtn) {
  clearCartBtn.addEventListener("click", () => {
    cart = [];
    setCartMessage("");
    renderCart();
  });
}

if (searchEl) searchEl.addEventListener("input", renderCatalog);
if (categoryEl) categoryEl.addEventListener("change", renderCatalog);

async function init() {
  if (statusEl) statusEl.textContent = "Loading products from mock API...";
  if (gridEl) gridEl.innerHTML = `<p class="loading-state">Loading catalog...</p>`;

  try {
    const { items, source } = await fetchMockProducts();

    if (!Array.isArray(items) || items.length === 0) {
      products = [];
      populateCategories();
      renderCatalog();
      if (statusEl) statusEl.textContent = "No products available in API response.";
      return;
    }

    products = items;
    populateCategories();
    renderCatalog();
    renderCart();
    if (statusEl) {
      statusEl.textContent = `Showing ${products.length} of ${products.length} products (source: ${source})`;
    }
  } catch (error) {
    console.error("Failed to load mock API:", error);
    products = [];
    populateCategories();
    if (gridEl) {
      gridEl.innerHTML = `<p class="error-state">Failed to load mock product API. Please check your data source.</p>`;
    }
    if (statusEl) statusEl.textContent = "Error loading catalog.";
  }
}

init();
