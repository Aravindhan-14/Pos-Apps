// pos.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
  getFirestore, collection, query, orderBy, getDocs, addDoc, writeBatch, doc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBSCeGehg9pKTrmb8l0LF4S031QH1w_jGs",
  authDomain: "pos-app-b86b7.firebaseapp.com",
  projectId: "pos-app-b86b7",
  storageBucket: "pos-app-b86b7.appspot.com",
  messagingSenderId: "157276001900",
  appId: "1:157276001900:web:5946dd348d51acf717ea49",
  measurementId: "G-K8MBVRHWGB"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* DOM */
const userEmail = document.getElementById('userEmail');
const logoutBtn = document.getElementById('logoutBtn');
const productsList = document.getElementById('productsList');
const productSearch = document.getElementById('productSearch');
const cartTotalEl = document.getElementById('cartTotal');
const checkoutBtn = document.getElementById('checkoutBtn');
const clearBtn = document.getElementById('clearBtn');
const recentSales = document.getElementById('recentSales');

let products = [];
let cart = [];
let currentUserUid = null;

onAuthStateChanged(auth, async (user) => {
  if (!user) return location.href = "login.html";
  currentUserUid = user.uid;
  userEmail.textContent = user.email;
  await loadProducts();
  await loadRecentSales();
});

// logout
logoutBtn.addEventListener('click', () => signOut(auth));

async function loadProducts() {
  productsList.innerHTML = 'Loading...';
  try {
    const q = query(collection(db, "products"), orderBy("name"));
    const snap = await getDocs(q);
    products = [];
    productsList.innerHTML = '';
    snap.forEach(s => {
      const d = s.data();
      products.push(d);
      const el = document.createElement('div');
      el.className = 'product-item';
      el.innerHTML = `<div>
        <div><strong>${d.name}</strong></div>
        <div class="smallmuted">Size: ${d.size || ''} • ₹${Number(d.price || 0).toFixed(2)} • ${d.stock ?? 0} left</div>
      </div>
      <div>
        <input type="number" value="1" min="1" style="width:60px;margin-right:6px" data-qty="${d.sku}" />
        <button class="btn" data-sku="${d.sku}">Add</button>
      </div>`;
      productsList.appendChild(el);
    });

    // attach buttons
    productsList.querySelectorAll('button[data-sku]').forEach(b => b.addEventListener('click', () => {
      const sku = b.dataset.sku;
      const qtyEl = document.querySelector(`input[data-qty="${sku}"]`);
      const qty = Number(qtyEl?.value || 1);
      addToCart(sku, qty);
    }));
  } catch (e) {
    console.error(e);
    productsList.innerHTML = 'Failed to load products';
  }
}

function addToCart(sku, qty = 1) {
  const p = products.find(x => x.sku === sku);
  if (!p) return alert('Product not found');
  const ex = cart.find(c => c.sku === sku);
  if (ex) { ex.qty += qty; } else { cart.push({ sku: p.sku, name: p.name, price: Number(p.price), qty }); }
  renderCart();
}

function renderCart() {
  const cartEl = document.getElementById('cart');
  let subtotal = 0;
  // build items list
  const lines = cart.map(it => {
    subtotal += it.price * it.qty;
    return `<div>${it.name} × ${it.qty} — ₹${(it.price * it.qty).toFixed(2)}</div>`;
  }).join('');
  cartEl.innerHTML = `<div>Total: ₹ <span id="cartTotal">${subtotal.toFixed(2)}</span></div>
  <div style="margin-top:8px"><button id="checkoutBtn" class="btn">Checkout</button> <button id="clearBtn" class="btn ghost">Clear</button></div>
  <div style="margin-top:8px">${lines}</div>`;
  // rebind listeners
  document.getElementById('checkoutBtn').addEventListener('click', checkout);
  document.getElementById('clearBtn').addEventListener('click', () => { cart=[]; renderCart(); });
}

async function checkout() {
  if (!cart.length) return alert('Cart empty');
  if (!confirm('Proceed to checkout?')) return;
  const subtotal = cart.reduce((s,i)=>s + i.price * i.qty, 0);
  const tax = +(subtotal * 0.05).toFixed(2);
  const total = +(subtotal + tax).toFixed(2);

  try {
    const saleRef = await addDoc(collection(db, "sales"), {
      createdAt: serverTimestamp(),
      items: cart.map(i=>({ sku: i.sku, name: i.name, price: i.price, qty: i.qty})),
      subtotal, tax, total, paymentMode: "CASH", processedBy: currentUserUid || null
    });

    // update stock via batch
    const batch = writeBatch(db);
    cart.forEach(item => {
      const prod = products.find(p=>p.sku === item.sku) || { stock:0 };
      const newStock = Math.max(0, (prod.stock||0) - item.qty);
      const pRef = doc(db, "products", item.sku);
      batch.set(pRef, { stock: newStock, updatedAt: serverTimestamp() }, { merge: true });
    });
    await batch.commit();

    alert('Sale recorded: ' + saleRef.id);
    cart = []; renderCart();
    await loadProducts(); await loadRecentSales();
    // print simple invoice
    printInvoice(saleRef.id, subtotal, tax, total);
  } catch (e) {
    console.error(e); alert('Checkout failed: ' + e.message);
  }
}

function printInvoice(id, subtotal, tax, total) {
  let txt = `T SHIRT MART\nInvoice: ${id}\n\n`;
  cart.forEach(it => { txt += `${it.name} × ${it.qty} → ₹${(it.price*it.qty).toFixed(2)}\n`; });
  txt += `\nSubtotal: ₹${subtotal.toFixed(2)}\nTax: ₹${tax.toFixed(2)}\nTotal: ₹${total.toFixed(2)}\n\nThank you!`;
  const w = window.open('', '_blank');
  w.document.write(`<pre>${txt}</pre>`);
  w.print();
}

async function loadRecentSales() {
  recentSales.innerHTML = 'Loading...';
  try {
    const q = query(collection(db, "sales"), orderBy("createdAt", "desc"), );
    const snap = await getDocs(q);
    recentSales.innerHTML = '';
    let i = 0;
    snap.forEach(s => {
      if (i++ > 8) return;
      const d = s.data();
      const el = document.createElement('div');
      el.className = 'smallmuted';
      el.innerHTML = `#${s.id.slice(0,6)} — ₹${Number(d.total||0).toFixed(2)} <div class="smallmuted">${d.createdAt?.toDate?.().toLocaleString()||''}</div>`;
      recentSales.appendChild(el);
    });
  } catch (e) {
    recentSales.innerHTML = 'Failed';
    console.error(e);
  }
}

/* search */
productSearch.addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  const filtered = products.filter(p => p.name.toLowerCase().includes(q) || (p.sku||'').toLowerCase().includes(q));
  productsList.innerHTML = '';
  filtered.forEach(d => {
    const el = document.createElement('div');
    el.className = 'product-item';
    el.innerHTML = `<div><strong>${d.name}</strong><div class="smallmuted">₹${Number(d.price).toFixed(2)} • ${d.stock||0} left</div></div>
    <div><button class="btn" data-sku="${d.sku}">Add</button></div>`;
    productsList.appendChild(el);
  });
  productsList.querySelectorAll('button[data-sku]').forEach(b=>b.addEventListener('click', ()=>addToCart(b.dataset.sku,1)));
});
