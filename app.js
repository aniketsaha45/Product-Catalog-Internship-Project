// Candidate data sources supporting both local preview and GitHub Pages paths
const API_CANDIDATES = [
  "./data/mock-products.json",
  "./mock-products.json",
  "./practice-data.csv",
  "./data/practice-data.csv"
];

// Offline fallback dataset when external files cannot be fetched
const FALLBACK_MOCK_PRODUCTS = [
  { product_id: "PRODUCT-001", product_name: "Sample C", category: "Office", price: 94, stock: 1 },
  { product_id: "PRODUCT-002", product_name: "Sample A", category: "Electronics", price: 357, stock: 1 },
  { product_id: "PRODUCT-003", product_name: "Sample C", category: "Accessories", price: 147, stock: 18 },
  { product_id: "PRODUCT-004", product_name: "Sample C", category: "Office", price: 445, stock: 20 },
  { product_id: "PRODUCT-005", product_name: "Sample B", category: "Office", price: 151, stock: 0 },
  { product_id: "PRODUCT-006", product_name: "Sample A", category: "Office", price: 353, stock: 16 }
];

// Catalog DOM elements
const gridEl = document.getElementById("catalogGrid");
const statusEl = document.getElementById("statusEl") || document.getElementById("statusText");
const searchEl = document.getElementById("searchInput");
const categoryEl = document.getElementById("categoryFilter");
const themeToggleEl = document.getElementById("themeToggle");

// Cart DOM elements
const cartItemsEl = document.getElementById("cartItems");
const cartTotalItemsEl = document.getElementById("cartCount") || document.getElementById("cartTotalItems");
const cartSubtotalEl = document.getElementById("cartSubtotal");
const cartMessageEl = document.getElementById("cartMessage");
const clearCartBtnEl = document.getElementById("clearCartBtn");

let products = [];
let cart = [];

// Theme toggle persistence
function initThemeToggle() {
  const savedTheme = localStorage.getItem("catalog-theme");
  const isDark = savedTheme === "dark";
  document.body.classList.toggle("dark-theme", isDark);

  if (themeToggleEl) {
    themeToggleEl.checked = isDark;
    themeToggleEl.addEventListener("change", () => {
      const enabled = themeToggleEl.checked;
      document.body.classList.toggle("dark-theme", enabled);
      localStorage.setItem("catalog-theme", enabled ? "dark" : "light");
    });
  }
}

// Format numeric values as INR currency
const formatINR = (amount) => {
  const numeric = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(numeric);
};

// Normalize raw JSON or CSV rows into a consistent product schema
function normalizeProduct(row, index = 0) {
  const rawId = row?.product_id ?? row?.id ?? `PRODUCT-${String(index + 1).padStart(3, "0")}`;
  const product_id = String(rawId).trim() || `PRODUCT-${String(index + 1).padStart(3, "0")}`;

  const rawName = row?.product_name ?? row?.name ?? row?.title ?? "Unnamed Product";
  const product_name = String(rawName).trim() || "Unnamed Product";

  const rawCategory = row?.category ?? "Uncategorized";
  const category = String(rawCategory).trim() || "Uncategorized";

  const parsedPrice = Number(row?.price);
  const price = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;

  const parsedStock = Number(row?.stock);
  const stock = Number.isFinite(parsedStock) && parsedStock >= 0 ? Math.floor(parsedStock) : 0;

  return { product_id, product_name, category, price, stock };
}

// Parse CSV text into normalized product records
function parseCsvProducts(csvText) {
  const lines = String(csvText || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) return [];

  const splitCsvLine = (line) => {
    const cells = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = splitCsvLine(lines[i]);
    const record = {};
    headers.forEach((header, idx) => {
      record[header] = values[idx] ?? "";
    });
    rows.push(normalizeProduct(record, i - 1));
  }

  return rows;
}

// Extract product arrays from various JSON response shapes
function parseJsonPayload(payload) {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.products)
      ? payload.products
      : Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.data)
          ? payload.data
          : [];

  return list.map((item, idx) => normalizeProduct(item, idx));
}

// Fetch products across candidate URLs with fallback to built-in data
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

      if (url.toLowerCase().endsWith(".csv")) {
        const items = parseCsvProducts(rawText);
        if (items.length > 0) {
          return { items, source: url };
        }
      } else {
        const parsed = JSON.parse(rawText);
        const items = parseJsonPayload(parsed);
        if (items.length > 0) {
          return { items, source: url };
        }
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (lastError) {
    console.warn("Falling back to built-in mock data:", lastError);
  }

  return {
    items: FALLBACK_MOCK_PRODUCTS.map((item, idx) => normalizeProduct(item, idx)),
    source: "fallback-mock"
  };
}

// Populate category dropdown while preserving existing selection if possible
function populateCategories() {
  if (!categoryEl) return;

  const previous = categoryEl.value || "all";
  categoryEl.innerHTML = "";

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "All Categories";
  categoryEl.appendChild(allOption);

  const categories = [...new Set(products.map((p) => p.category))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  categories.forEach((cat) => {
    const option = document.createElement("option");
    option.value = cat;
    option.textContent = cat;
    categoryEl.appendChild(option);
  });

  const exists = [...categoryEl.options].some((opt) => opt.value === previous);
  categoryEl.value = exists ? previous : "all";
}

// Escape text for safe HTML interpolation
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Escape text for safe HTML attributes
function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}

// Render filtered product cards and update status summary
function renderCatalog() {
  if (!gridEl) return;

  const query = (searchEl?.value || "").trim().toLowerCase();
  const selectedCategory = categoryEl?.value || "all";

  const filtered = products.filter((p) => {
    const matchesQuery =
      !query ||
      p.product_name.toLowerCase().includes(query) ||
      p.product_id.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query);

    const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;
    return matchesQuery && matchesCategory;
  });

  if (statusEl && products.length > 0) {
    statusEl.textContent = `Showing ${filtered.length} of ${products.length} products`;
  }

  if (filtered.length === 0) {
    gridEl.innerHTML = `<p class="empty-state">No products match your filter.</p>`;
    return;
  }

  gridEl.innerHTML = filtered
    .map((p) => {
      const inStock = p.stock > 0;
      const stockClass = inStock ? "stock" : "stock out";
      const stockText = inStock ? `In stock: ${p.stock}` : "Out of stock";
      const safeId = escapeAttr(p.product_id);

      return `
        <article class="card">
          <div>
            <h3>${escapeHtml(p.product_name)}</h3>
            <span class="meta">ID: ${escapeHtml(p.product_id)} | ${escapeHtml(p.category)}</span>
          </div>
          <div>
            <p class="price">${formatINR(p.price)}</p>
            <p class="${stockClass}">${stockText}</p>
          </div>
          <button
            class="btn-primary"
            type="button"
            ${inStock ? "" : "disabled"}
            onclick="addToCart('${safeId}')"
          >
            ${inStock ? "Add to Cart" : "Unavailable"}
          </button>
        </article>
      `;
    })
    .join("");
}

// Display transient feedback messages in the cart panel
function setCartMessage(msg = "") {
  if (cartMessageEl) {
    cartMessageEl.textContent = msg;
  }
}

// Add a product to the cart while enforcing stock limits
function addToCart(productId) {
  const product = products.find((p) => p.product_id === productId);
  if (!product) {
    setCartMessage("Product not found.");
    return;
  }

  if (product.stock <= 0) {
    setCartMessage(`${product.product_name} is out of stock.`);
    return;
  }

  const existing = cart.find((item) => item.product_id === productId);
  if (existing) {
    if (existing.quantity >= product.stock) {
      setCartMessage(`Limit reached: only ${product.stock} available in stock for ${product.product_name}.`);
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

// Adjust cart item quantity or remove when reaching zero
function updateQuantity(productId, delta) {
  const item = cart.find((entry) => entry.product_id === productId);
  if (!item) return;

  const product = products.find((p) => p.product_id === productId);
  const maxStock = product ? product.stock : item.stock;
  const nextQty = item.quantity + delta;

  if (nextQty <= 0) {
    removeFromCart(productId);
    return;
  }

  if (nextQty > maxStock) {
    setCartMessage(`Limit reached: only ${maxStock} available in stock for ${item.product_name}.`);
    return;
  }

  item.quantity = nextQty;
  setCartMessage("");
  renderCart();
}

// Remove a single item from the cart
function removeFromCart(productId) {
  cart = cart.filter((entry) => entry.product_id !== productId);
  setCartMessage("");
  renderCart();
}

// Render cart line items, totals, and subtotal
function renderCart() {
  if (!cartItemsEl) return;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<p class="empty-state">Your cart is empty.</p>`;
    if (cartTotalItemsEl) cartTotalItemsEl.textContent = "0";
    if (cartSubtotalEl) cartSubtotalEl.textContent = formatINR(0);
    return;
  }

  cartItemsEl.innerHTML = cart
    .map((item) => {
      const lineTotal = item.price * item.quantity;
      const safeId = escapeAttr(item.product_id);

      return `
        <div class="cart-item">
          <div class="cart-item-header">
            <span>${escapeHtml(item.product_name)}</span>
            <span>${formatINR(lineTotal)}</span>
          </div>
          <div class="cart-item-controls">
            <div class="qty-controls">
              <button type="button" onclick="updateQuantity('${safeId}', -1)">-</button>
              <span>${item.quantity}</span>
              <button type="button" onclick="updateQuantity('${safeId}', 1)">+</button>
            </div>
            <button class="btn-danger" type="button" onclick="removeFromCart('${safeId}')">Remove</button>
          </div>
        </div>
      `;
    })
    .join("");

  const totalItems = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (cartTotalItemsEl) cartTotalItemsEl.textContent = String(totalItems);
  if (cartSubtotalEl) cartSubtotalEl.textContent = formatINR(subtotal);
}

// Attach filter and cart action listeners
if (clearCartBtnEl) {
  clearCartBtnEl.addEventListener("click", () => {
    cart = [];
    setCartMessage("");
    renderCart();
  });
}

if (searchEl) searchEl.addEventListener("input", renderCatalog);
if (categoryEl) categoryEl.addEventListener("change", renderCatalog);

// Load catalog data and clear loading text once rendered
async function init() {
  initThemeToggle();
  if (gridEl) gridEl.innerHTML = `<p class="loading-state">Loading catalog...</p>`;

  try {
    const { items, source } = await fetchMockProducts();

    if (!Array.isArray(items) || items.length === 0) {
      products = [];
      populateCategories();
      renderCatalog();
      renderCart();
      if (statusEl) statusEl.textContent = "No products available in API response.";
      return;
    }

    products = items;
    populateCategories();
    renderCatalog();
    renderCart();

    // Overwrite the initial loading message after rendering completes
    if (statusEl) {
      statusEl.textContent = `Showing ${products.length} of ${products.length} products (source: ${source})`;
    }
  } catch (error) {
    console.error("Failed to load mock API:", error);
    products = [];
    populateCategories();
    renderCart();
    if (gridEl) {
      gridEl.innerHTML = `<p class="error-state">Failed to load mock product API. Please check your data source.</p>`;
    }
    if (statusEl) statusEl.textContent = "Error loading catalog.";
  }
}

init();
