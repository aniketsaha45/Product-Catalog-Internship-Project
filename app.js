// Candidate data sources supporting both local preview and GitHub Pages paths
const API_CANDIDATES = [
  "data/mock-products.json",
  "./data/mock-products.json",
  "mock-products.json",
  "./mock-products.json",
  "practice-data.csv",
  "./practice-data.csv",
  "data/practice-data.csv",
  "./data/practice-data.csv"
];

// Offline fallback dataset when external files cannot be fetched
const FALLBACK_MOCK_PRODUCTS = [
  { product_id: "PRODUCT-001", product_name: "Sample C", category: "Office", price: 94, stock: 1 },
  { product_id: "PRODUCT-002", product_name: "Sample A", category: "Electronics", price: 357, stock: 1 },
  { product_id: "PRODUCT-003", product_name: "Sample C", category: "Accessories", price: 147, stock: 18 },
  { product_id: "PRODUCT-004", product_name: "Sample A", category: "Office", price: 353, stock: 16 },
  { product_id: "PRODUCT-005", product_name: "Sample B", category: "Office", price: 151, stock: 0 },
  { product_id: "PRODUCT-006", product_name: "Sample A", category: "Office", price: 353, stock: 16 },
  { product_id: "PRODUCT-007", product_name: "Sample B", category: "Electronics", price: 404, stock: 9 },
  { product_id: "PRODUCT-008", product_name: "Sample A", category: "Office", price: 176, stock: 16 }
];

const CART_STORAGE_KEY = "product_catalog_cart_v1";

// Catalog DOM elements
const gridEl =
  document.getElementById("catalogGrid") ||
  document.getElementById("productsGrid") ||
  document.querySelector(".catalog-grid");
const statusEl =
  document.getElementById("statusText") ||
  document.getElementById("loadingStatus") ||
  document.querySelector(".status-text");
const searchEl =
  document.getElementById("searchInput") ||
  document.querySelector('input[type="search"]');
const categoryEl =
  document.getElementById("categoryFilter") ||
  document.querySelector("select");

// Cart DOM elements
const cartItemsEl =
  document.getElementById("cartItems") ||
  document.querySelector(".cart-items");
const cartTotalItemsEl =
  document.getElementById("cartTotalItems") ||
  document.getElementById("totalItems");
const cartSubtotalEl =
  document.getElementById("cartSubtotal") ||
  document.getElementById("subtotal");
const cartMessageEl =
  document.getElementById("cartMessage") ||
  document.querySelector(".cart-message");
const clearCartBtnEl =
  document.getElementById("clearCartBtn") ||
  document.getElementById("clearCart");

let allProducts = [];
let cart = loadCart();

function hideStatusBanner() {
  if (!statusEl) return;
  statusEl.textContent = "";
  statusEl.style.display = "none";
}

function showCartMessage(message, isError = false) {
  if (!cartMessageEl) return;
  cartMessageEl.textContent = message || "";
  cartMessageEl.style.display = message ? "block" : "none";
  cartMessageEl.classList.toggle("error", Boolean(isError));
}

function formatINR(value) {
  const num = Number(value) || 0;
  return `₹${num.toFixed(2)}`;
}

function normalizeProduct(raw, index = 0) {
  const id = raw?.product_id ?? raw?.id ?? `PRODUCT-${String(index + 1).padStart(3, "0")}`;
  const name = raw?.product_name ?? raw?.name ?? `Sample ${String.fromCharCode(65 + (index % 3))}`;
  const category = raw?.category ?? "General";
  const price = Number(raw?.price ?? 0);
  const stock = Number(raw?.stock ?? 0);

  return {
    product_id: String(id).trim(),
    product_name: String(name).trim(),
    category: String(category).trim() || "General",
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    stock: Number.isFinite(stock) && stock >= 0 ? Math.floor(stock) : 0
  };
}

function extractProductsFromPayload(payload) {
  if (Array.isArray(payload)) {
    return payload.map(normalizeProduct);
  }
  if (payload && Array.isArray(payload.products)) {
    return payload.products.map(normalizeProduct);
  }
  return [];
}

function parseCsvRow(line) {
  const values = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      values.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  values.push(current.trim());
  return values;
}

function parseCsvProducts(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = parseCsvRow(lines[0]);
  return lines.slice(1).map((line, index) => {
    const cols = parseCsvRow(line);
    const row = {};
    headers.forEach((header, i) => {
      row[header] = cols[i] ?? "";
    });
    return normalizeProduct(row, index);
  });
}

async function fetchProducts() {
  for (const candidate of API_CANDIDATES) {
    try {
      const response = await fetch(candidate, { cache: "no-store" });
      if (!response.ok) {
        continue;
      }

      const text = await response.text();
      if (candidate.toLowerCase().endsWith(".csv")) {
        const parsedCsv = parseCsvProducts(text);
        if (parsedCsv.length > 0) return parsedCsv;
      } else {
        const parsedJson = JSON.parse(text);
        const normalized = extractProductsFromPayload(parsedJson);
        if (normalized.length > 0) return normalized;
      }
    } catch (_) {
      // Ignore failed candidate and try next source
    }
  }

  return FALLBACK_MOCK_PRODUCTS.map(normalizeProduct);
}

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => ({
        product_id: String(item.product_id || ""),
        product_name: String(item.product_name || "Item"),
        category: String(item.category || "General"),
        price: Number(item.price) || 0,
        quantity: Math.max(0, Math.floor(Number(item.quantity) || 0))
      }))
      .filter((item) => item.product_id && item.quantity > 0);
  } catch (_) {
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch (_) {
    // Ignore storage quota or privacy mode errors
  }
}

function getProductStock(productId) {
  const found = allProducts.find((p) => p.product_id === productId);
  return found ? found.stock : Infinity;
}

function populateCategoryFilter(products) {
  if (!categoryEl) return;
  const currentValue = categoryEl.value || "all";
  const categories = Array.from(
    new Set(products.map((p) => p.category).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  categoryEl.innerHTML = `<option value="all">All Categories</option>`;
  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categoryEl.appendChild(opt);
  });

  if (categories.includes(currentValue)) {
    categoryEl.value = currentValue;
  } else {
    categoryEl.value = "all";
  }
}

function getFilteredProducts() {
  const query = (searchEl?.value || "").trim().toLowerCase();
  const selectedCategory = categoryEl?.value || "all";

  return allProducts.filter((product) => {
    const matchesCategory =
      selectedCategory === "all" || product.category === selectedCategory;
    const matchesQuery =
      !query ||
      product.product_name.toLowerCase().includes(query) ||
      product.product_id.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });
}

function renderCatalog() {
  hideStatusBanner();
  if (!gridEl) return;

  const filtered = getFilteredProducts();
  gridEl.innerHTML = "";

  if (filtered.length === 0) {
    gridEl.innerHTML = `<p class="empty-catalog">No matching products found.</p>`;
    return;
  }

  filtered.forEach((product) => {
    const inCart = cart.find((item) => item.product_id === product.product_id);
    const inCartQty = inCart ? inCart.quantity : 0;
    const remainingStock = Math.max(0, product.stock - inCartQty);
    const isOutOfStock = product.stock <= 0 || remainingStock <= 0;

    const card = document.createElement("div");
    card.className = "product-card";
    card.innerHTML = `
      <div class="product-header">
        <h3 class="product-name">${escapeHtml(product.product_name)}</h3>
        <span class="product-id">ID: ${escapeHtml(product.product_id)} | ${escapeHtml(product.category)}</span>
      </div>
      <div class="product-price">${formatINR(product.price)}</div>
      <div class="product-stock ${product.stock <= 0 ? "out-of-stock" : "in-stock"}">
        ${product.stock > 0 ? `In stock: ${product.stock}` : "Out of stock"}
      </div>
      <button
        type="button"
        class="add-to-cart-btn"
        data-product-id="${escapeHtml(product.product_id)}"
        ${isOutOfStock ? "disabled" : ""}
      >
        ${product.stock <= 0 ? "Unavailable" : isOutOfStock ? "Max in Cart" : "Add to Cart"}
      </button>
    `;
    gridEl.appendChild(card);
  });
}

function addToCart(productId) {
  const product = allProducts.find((p) => p.product_id === productId);
  if (!product || product.stock <= 0) {
    showCartMessage("This product is currently out of stock.", true);
    return;
  }

  const existing = cart.find((item) => item.product_id === productId);
  const currentQty = existing ? existing.quantity : 0;

  if (currentQty >= product.stock) {
    showCartMessage(
      `Limit reached: only ${product.stock} available in stock for ${product.product_name}.`,
      true
    );
    return;
  }

  if (existing) {
    existing.quantity = currentQty + 1;
    existing.price = product.price;
    existing.product_name = product.product_name;
    existing.category = product.category;
  } else {
    cart.push({
      product_id: product.product_id,
      product_name: product.product_name,
      category: product.category,
      price: product.price,
      quantity: 1
    });
  }

  showCartMessage("");
  saveCart();
  renderCart();
  renderCatalog();
}

function updateCartQuantity(productId, delta) {
  const idx = cart.findIndex((item) => item.product_id === productId);
  if (idx === -1) return;

  const item = cart[idx];
  const stockLimit = getProductStock(productId);
  const nextQty = item.quantity + delta;

  if (nextQty <= 0) {
    cart.splice(idx, 1);
    showCartMessage("");
  } else if (nextQty > stockLimit) {
    showCartMessage(
      `Limit reached: only ${stockLimit} available in stock for ${item.product_name}.`,
      true
    );
    return;
  } else {
    item.quantity = nextQty;
    showCartMessage("");
  }

  saveCart();
  renderCart();
  renderCatalog();
}

function removeFromCart(productId) {
  cart = cart.filter((item) => item.product_id !== productId);
  showCartMessage("");
  saveCart();
  renderCart();
  renderCatalog();
}

function clearCart() {
  cart = [];
  showCartMessage("");
  saveCart();
  renderCart();
  renderCatalog();
}

function renderCart() {
  const normalizedCart = cart
    .map((item) => ({
      ...item,
      quantity: Math.max(0, Math.floor(Number(item.quantity) || 0)),
      price: Number(item.price) || 0
    }))
    .filter((item) => item.quantity > 0);

  cart = normalizedCart;

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.quantity * item.price, 0);

  if (cartTotalItemsEl) {
    cartTotalItemsEl.textContent = String(totalItems);
  }
  if (cartSubtotalEl) {
    cartSubtotalEl.textContent = formatINR(subtotal);
  }

  if (!cartItemsEl) return;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p class="empty-cart">Your cart is empty.</p>`;
    return;
  }

  cartItemsEl.innerHTML = cart
    .map((item) => {
      const lineTotal = item.quantity * item.price;
      return `
        <div class="cart-item" data-product-id="${escapeHtml(item.product_id)}">
          <div class="cart-item-info">
            <div class="cart-item-name">${escapeHtml(item.product_name)}</div>
            <div class="cart-item-meta">${escapeHtml(item.product_id)} • ${formatINR(item.price)} each</div>
          </div>
          <div class="cart-item-controls">
            <button type="button" class="qty-btn" data-action="dec" data-product-id="${escapeHtml(item.product_id)}">-</button>
            <span class="qty-value">${item.quantity}</span>
            <button type="button" class="qty-btn" data-action="inc" data-product-id="${escapeHtml(item.product_id)}">+</button>
            <span class="cart-item-total">${formatINR(lineTotal)}</span>
            <button type="button" class="remove-btn" data-action="remove" data-product-id="${escapeHtml(item.product_id)}">Remove</button>
          </div>
        </div>
      `;
    })
    .join("");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function bindEvents() {
  if (searchEl) {
    searchEl.addEventListener("input", renderCatalog);
  }
  if (categoryEl) {
    categoryEl.addEventListener("change", renderCatalog);
  }

  if (gridEl) {
    gridEl.addEventListener("click", (event) => {
      const btn = event.target.closest(".add-to-cart-btn");
      if (!btn || btn.disabled) return;
      const productId = btn.getAttribute("data-product-id");
      if (productId) addToCart(productId);
    });
  }

  if (cartItemsEl) {
    cartItemsEl.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      const productId = btn.getAttribute("data-product-id");
      if (!productId) return;

      if (action === "inc") updateCartQuantity(productId, 1);
      else if (action === "dec") updateCartQuantity(productId, -1);
      else if (action === "remove") removeFromCart(productId);
    });
  }

  if (clearCartBtnEl) {
    clearCartBtnEl.addEventListener("click", clearCart);
  }
}

async function init() {
  hideStatusBanner();
  bindEvents();
  renderCart();

  allProducts = await fetchProducts();
  populateCategoryFilter(allProducts);
  renderCatalog();
  renderCart();
}

document.addEventListener("DOMContentLoaded", init);
