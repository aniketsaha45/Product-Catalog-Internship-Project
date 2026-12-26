const CSV_CANDIDATES = ["./practice-data.csv", "./data/practice-data.csv"];

const gridEl = document.getElementById("catalogGrid");
const statusEl = document.getElementById("statusEl");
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

const formatINR = (amount) => `₹${Number(amount || 0).toFixed(2)}`;

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(",").map((c) => c.trim());
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });

    const price = Number(row.price);
    const stock = Number(row.stock);

    return {
      product_id: row.product_id || "UNKNOWN",
      product_name: row.name || row.product_name || "Unnamed Product",
      category: row.category || "Uncategorized",
      price: Number.isFinite(price) ? price : 0,
      stock: Number.isFinite(stock) ? stock : 0,
    };
  });
}

function populateCategories() {
  categoryEl.innerHTML = '<option value="all">All Categories</option>';
  const categories = [...new Set(products.map((p) => p.category))].sort();
  categories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    categoryEl.appendChild(opt);
  });
}

function renderCatalog() {
  const query = searchEl.value.trim().toLowerCase();
  const selectedCat = categoryEl.value;

  const filtered = products.filter((p) => {
    const matchesQuery =
      p.product_name.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query) ||
      p.product_id.toLowerCase().includes(query);
    const matchesCat = selectedCat === "all" || p.category === selectedCat;
    return matchesQuery && matchesCat;
  });

  gridEl.innerHTML = "";
  statusEl.textContent = `Showing ${filtered.length} of ${products.length} products.`;

  if (filtered.length === 0) {
    gridEl.innerHTML = "<p>No matching products found.</p>";
    return;
  }

  filtered.forEach((p) => {
    const card = document.createElement("div");
    card.className = "card";
    const isOutOfStock = p.stock <= 0;

    card.innerHTML = `
      <div>
        <h3>${p.product_name}</h3>
        <p class="meta">ID: ${p.product_id} | ${p.category}</p>
      </div>
      <div>
        <p class="price">${formatINR(p.price)}</p>
        <p class="stock ${isOutOfStock ? "out" : ""}">
          ${isOutOfStock ? "Out of stock" : `In stock: ${p.stock}`}
        </p>
      </div>
      <button class="btn-primary" ${isOutOfStock ? "disabled" : ""} onclick="addToCart('${p.product_id}')">
        ${isOutOfStock ? "Unavailable" : "Add to Cart"}
      </button>
    `;
    gridEl.appendChild(card);
  });
}

function showCartMessage(msg) {
  cartMessageEl.textContent = msg;
  setTimeout(() => {
    if (cartMessageEl.textContent === msg) {
      cartMessageEl.textContent = "";
    }
  }, 3000);
}

function addToCart(productId) {
  const product = products.find((p) => p.product_id === productId);
  if (!product) {
    showCartMessage("Error: Product not found.");
    return;
  }
  if (product.stock <= 0) {
    showCartMessage(`"${product.product_name}" is out of stock.`);
    return;
  }

  const existing = cart.find((item) => item.product_id === productId);
  if (existing) {
    if (existing.quantity >= product.stock) {
      showCartMessage(`Limit reached! Only ${product.stock} available in stock.`);
      return;
    }
    existing.quantity += 1;
  } else {
    cart.push({
      product_id: product.product_id,
      product_name: product.product_name,
      price: product.price,
      stock: product.stock,
      quantity: 1,
    });
  }
  renderCart();
}

function updateQuantity(productId, delta) {
  const item = cart.find((i) => i.product_id === productId);
  if (!item) return;

  const newQty = item.quantity + delta;

  if (newQty <= 0) {
    removeFromCart(productId);
    return;
  }
  if (newQty > item.stock) {
    showCartMessage(`Cannot exceed available stock (${item.stock}) for ${item.product_name}.`);
    return;
  }

  item.quantity = newQty;
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter((item) => item.product_id !== productId);
  renderCart();
}

clearCartBtn.addEventListener("click", () => {
  cart = [];
  renderCart();
});

function renderCart() {
  cartItemsEl.innerHTML = "";

  if (cart.length === 0) {
    cartItemsEl.innerHTML = '<p class="empty-cart">Your cart is empty.</p>';
    cartCountEl.textContent = "0";
    cartSubtotalEl.textContent = formatINR(0);
    return;
  }

  let totalItems = 0;
  let subtotal = 0;

  cart.forEach((item) => {
    const lineTotal = item.price * item.quantity;
    totalItems += item.quantity;
    subtotal += lineTotal;

    const div = document.createElement("div");
    div.className = "cart-item";
    div.innerHTML = `
      <div class="cart-item-header">
        <span>${item.product_name}</span>
        <span>${formatINR(lineTotal)}</span>
      </div>
      <div class="cart-item-controls">
        <div class="qty-controls">
          <button onclick="updateQuantity('${item.product_id}', -1)">-</button>
          <span>${item.quantity}</span>
          <button onclick="updateQuantity('${item.product_id}', 1)">+</button>
        </div>
        <button class="btn-danger" onclick="removeFromCart('${item.product_id}')">Remove</button>
      </div>
    `;
    cartItemsEl.appendChild(div);
  });

  cartCountEl.textContent = totalItems;
  cartSubtotalEl.textContent = formatINR(subtotal);
}

async function fetchFirstCSV() {
  for (const path of CSV_CANDIDATES) {
    try {
      const res = await fetch(`${path}?v=${Date.now()}`, { cache: "no-store" });
      if (res.ok) return await res.text();
    } catch (_) {}
  }
  throw new Error("CSV file not found in root or data folder.");
}

async function init() {
  try {
    const text = await fetchFirstCSV();
    products = parseCSV(text);
    populateCategories();
    renderCatalog();
    renderCart();
  } catch (err) {
    statusEl.textContent = `Error: ${err.message}. Use Live Server to preview.`;
  }
}

searchEl.addEventListener("input", renderCatalog);
categoryEl.addEventListener("change", renderCatalog);

init();
