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
const gridEl = document.getElementById("catalogGrid");
const statusEl = document.getElementById("statusText");
const searchEl = document.getElementById("searchInput");
const categoryEl = document.getElementById("categoryFilter");

// Cart DOM elements
const cartItemsEl = document.getElementById("cartItems");
const cartTotalItemsEl = document.getElementById("cartTotalItems");
const cartSubtotalEl = document.getElementById("cartSubtotal");
const cartMessageEl = document.getElementById("cartMessage");
const clearCartBtnEl = document.getElementById("clearCartBtn");

let allProducts = [];
let cart = loadCart();

function hideLoadingStatus() {
  if (!statusEl) return;
  statusEl.textContent = "";
  statusEl.style.display = "none";
}

function showCartMessage(msg, isError = false) {
  if (!cartMessageEl) return;
  cartMessageEl.textContent = msg || "";
  cartMessageEl.style.display = msg ? "block" : "none";
  cartMessageEl.classList.toggle("error", Boolean(isError));
}

function formatINR(amount) {
  return `₹${(Number(amount) || 0).toFixed(2)}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeProduct(raw, index = 0) {
  const productId = String(
    raw?.product_id ?? raw?.id ?? `PRODUCT-${String(index + 1).padStart(3, "0")}`
  ).trim();
  const productName = String(
    raw?.product_name ?? raw?.name ?? `Sample ${String.fromCharCode(65 + (index % 3))}`
  ).trim();
  const category = String(raw?.category ?? "General").trim() || "General";
  const price = Number(raw?.price ?? 0);
  const stock = Number(raw?.stock ?? 0);

  return {
    product_id: productId,
    product_name: productName,
    category,
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    stock: Number.isFinite(stock) && stock >= 0 ? Math.floor(stock) : 0
  };
}

function extractProductsFromPayload(payload) {
  if (Array.isArray(payload)) return payload.map(normalizeProduct);
  if (payload && Array.isArray(payload.products)) return payload.products.map(normalizeProduct);
  return [];
}

function parseCsvRow(line) {
  const result = [];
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
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvProducts(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvRow(lines[0]);
  return lines.slice(1).map((line, idx) => {
    const cols = parseCsvRow(line);
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });
    return normalizeProduct(row, idx);
  });
}

async function fetchProducts() {
  for (const candidate of API_CANDIDATES) {
    try {
      const res = await fetch(candidate, { cache: "no-store" });
      if (!res.ok) continue;

      const text = await res.text();
      if (candidate.toLowerCase().endsWith(".csv")) {
        const parsed = parseCsvProducts(text);
        if (parsed.length > 0) return parsed;
      } else {
        const json = JSON.parse(text);
        const normalized = extractProductsFromPayload(json);
        if (normalized.length > 0) return normalized;
      }
    } catch (_) {
      // Try next candidate path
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
    // Ignore storage errors
  }
}

function populateCategories(products) {
  if (!categoryEl) return;
  const current = categoryEl.value || "all";
  const categories = Array.from(
    new Set(products.map((p) => p.category).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  categoryEl.innerHTML = `<option value="all">All Categories</option>`;
  categories.forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat;
    categoryEl.appendChild(option);
  });

  categoryEl.value = categories.includes(current) ? current : "all";
}

function getFilteredProducts() {
  const q = (searchEl?.value || "").trim().toLowerCase();
  const cat = categoryEl?.value || "all";

  return allProducts.filter((p) => {
    const matchCat = cat === "all" || p.category === cat;
    const matchQuery =
      !q ||
      p.product_name.toLowerCase().includes(q) ||
      p.product_id.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });
}

function renderCatalog() {
  hideLoadingStatus();
  if (!gridEl) return;

  const list = getFilteredProducts();
  if (list.length === 0) {
    gridEl.innerHTML = `<p class="empty-catalog">No matching products found.</p>`;
    return;
  }

  gridEl.innerHTML = list
    .map((p) => {
      const existing = cart.find((item) => item.product_id === p.product_id);
      const inCartQty = existing ? existing.quantity : 0;
      const outOfStock = p.stock <= 0;
      const reachedLimit = !outOfStock && inCartQty >= p.stock;

      return `
        <article class="product-card">
          <h3 class="product-name">${escapeHtml(p.product_name)}</h3>
          <p class="product-meta">ID: ${escapeHtml(p.product_id)} | ${escapeHtml(p.category)}</p>
          <p class="product-price">${formatINR(p.price)}</p>
          <p class="product-stock ${outOfStock ? "out-of-stock" : "in-stock"}">
            ${outOfStock ? "Out of stock" : `In stock: ${p.stock}`}
          </p>
          <button
            type="button"
            class="add-to-cart-btn"
            data-product-id="${escapeHtml(p.product_id)}"
            ${outOfStock || reachedLimit ? "disabled" : ""}
          >
            ${outOfStock ? "Unavailable" : reachedLimit ? "Max in Cart" : "Add to Cart"}
          </button>
        </article>
      `;
    })
    .join("");
}

function addToCart(productId) {
  const product = allProducts.find((p) => p.product_id === productId);
  if (!product || product.stock <= 0) {
    showCartMessage("This item is out of stock.", true);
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
    existing.quantity += 1;
    existing.price = product.price;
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

function changeQuantity(productId, delta) {
  const idx = cart.findIndex((item) => item.product_id === productId);
  if (idx === -1) return;

  const product = allProducts.find((p) => p.product_id === productId);
  const stockLimit = product ? product.stock : Infinity;
  const nextQty = cart[idx].quantity + delta;

  if (nextQty <= 0) {
    cart.splice(idx, 1);
    showCartMessage("");
  } else if (nextQty > stockLimit) {
    showCartMessage(
      `Limit reached: only ${stockLimit} available in stock for ${cart[idx].product_name}.`,
      true
    );
    return;
  } else {
    cart[idx].quantity = nextQty;
    showCartMessage("");
  }

  saveCart();
  renderCart();
  renderCatalog();
}

function removeItem(productId) {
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
  cart = cart
    .map((item) => ({
      ...item,
      quantity: Math.max(0, Math.floor(Number(item.quantity) || 0)),
      price: Number(item.price) || 0
    }))
    .filter((item) => item.quantity > 0);

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.quantity * item.price, 0);

  const totalEl = cartTotalItemsEl || document.getElementById("totalItems");
  const subEl = cartSubtotalEl || document.getElementById("subtotal");

  if (totalEl) totalEl.textContent = String(totalItems);
  if (subEl) subEl.textContent = formatINR(subtotal);

  if (!cartItemsEl) return;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p class="empty-cart">Your cart is empty.</p>`;
    return;
  }

  cartItemsEl.innerHTML = cart
    .map(
      (item) => `
        <div class="cart-item">
          <div class="cart-item-info">
            <div class="cart-item-name">${escapeHtml(item.product_name)}</div>
            <div class="cart-item-meta">${formatINR(item.price)} each</div>
          </div>
          <div class="cart-item-actions">
            <button type="button" class="qty-btn" data-action="dec" data-id="${escapeHtml(item.product_id)}">-</button>
            <span class="cart-item-qty">${item.quantity}</span>
            <button type="button" class="qty-btn" data-action="inc" data-id="${escapeHtml(item.product_id)}">+</button>
            <button type="button" class="remove-btn" data-action="remove" data-id="${escapeHtml(item.product_id)}">Remove</button>
          </div>
        </div>
      `
    )
    .join("");
}

function bindEvents() {
  searchEl?.addEventListener("input", renderCatalog);
  categoryEl?.addEventListener("change", renderCatalog);

  gridEl?.addEventListener("click", (e) => {
    const btn = e.target.closest(".add-to-cart-btn");
    if (!btn || btn.disabled) return;
    const id = btn.getAttribute("data-product-id");
    if (id) addToCart(id);
  });

  cartItemsEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const action = btn.getAttribute("data-action");
    const id = btn.getAttribute("data-id");
    if (!id) return;

    if (action === "inc") changeQuantity(id, 1);
    else if (action === "dec") changeQuantity(id, -1);
    else if (action === "remove") removeItem(id);
  });

  clearCartBtnEl?.addEventListener("click", clearCart);
}

async function init() {
  hideLoadingStatus();
  bindEvents();
  renderCart();

  allProducts = await fetchProducts();
  populateCategories(allProducts);
  renderCatalog();
  renderCart();
}

document.addEventListener("DOMContentLoaded", init);
