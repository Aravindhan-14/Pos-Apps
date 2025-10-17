// admin.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, getDoc,
  setDoc, deleteDoc, writeBatch, query, orderBy, limit, serverTimestamp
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
const adminEmail = document.getElementById('admin-email');
const logoutBtn = document.getElementById('logoutBtn');
const totalProducts = document.getElementById('totalProducts');
const totalSales = document.getElementById('totalSales');
const totalUsers = document.getElementById('totalUsers');
const todaySales = document.getElementById('todaySales');

const p_name = document.getElementById('p_name');
const p_sku = document.getElementById('p_sku');
const p_price = document.getElementById('p_price');
const p_stock = document.getElementById('p_stock');
const addProductBtn = document.getElementById('addProductBtn');
const inventoryList = document.getElementById('inventory-list');

const excelFileInput = document.getElementById('excelFile');
const uploadExcelBtn = document.getElementById('uploadExcelBtn');

const salesList = document.getElementById('sales-list');

/* Auth & role check */
onAuthStateChanged(auth, async (user) => {
  if (!user) { location.href = "login.html"; return; }
  adminEmail.textContent = user.email;
  // ensure role = admin
  const udoc = await getDoc(doc(db, "users", user.uid));
  if (!udoc.exists() || udoc.data().role !== 'admin') {
    alert('Access denied — admin only');
    await signOut(auth);
    return;
  }
  await loadStats();
  await loadProducts();
  await loadSales();
});

/* Logout */
logoutBtn.addEventListener('click', () => signOut(auth));

/* Product CRUD */
addProductBtn.addEventListener('click', async () => {
  const name = p_name.value.trim();
  const sku = p_sku.value.trim();
  const price = parseFloat(p_price.value);
  const stock = parseInt(p_stock.value);
  if (!name || !sku || isNaN(price) || isNaN(stock)) return alert('Fill all fields correctly');
  try {
    await setDoc(doc(db, "products", sku), { sku, name, price, stock, updatedAt: serverTimestamp() }, { merge: true });
    p_name.value = p_sku.value = p_price.value = p_stock.value = '';
    await loadProducts();
    await loadStats();
    alert('Product saved');
  } catch (e) {
    console.error(e); alert('Save failed: ' + e.message);
  }
});

async function loadProducts() {
  inventoryList.innerHTML = 'Loading...';
  try {
    const q = query(collection(db, "products"), orderBy("name"));
    const snap = await getDocs(q);
    inventoryList.innerHTML = '';
    snap.forEach(s => {
      const d = s.data();
      const div = document.createElement('div');
      div.className = 'product-item';
      div.innerHTML = `<div><strong>${d.name}</strong><div class="smallmuted">SKU: ${d.sku} • ₹${d.price} • stock: ${d.stock}</div></div>
      <div>
        <button class="btn ghost" data-edit="${d.sku}">Edit</button>
        <button class="btn" data-del="${d.sku}">Delete</button>
      </div>`;
      inventoryList.appendChild(div);
    });

    // listeners
    inventoryList.querySelectorAll('button[data-edit]').forEach(b => b.addEventListener('click', async () => {
      const sku = b.dataset.edit;
      const docSnap = await getDoc(doc(db, "products", sku));
      const p = docSnap.data();
      p_name.value = p.name; p_sku.value = p.sku; p_price.value = p.price; p_stock.value = p.stock;
    }));
    inventoryList.querySelectorAll('button[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Delete product?')) return;
      try {
        await deleteDoc(doc(db, "products", b.dataset.del));
        await loadProducts(); await loadStats();
      } catch (e) { alert('Delete failed'); }
    }));
  } catch (e) {
    inventoryList.innerHTML = 'Failed to load products';
    console.error(e);
  }
}

/* Stats */
async function loadStats() {
  const prodSnap = await getDocs(collection(db, "products"));
  totalProducts.textContent = prodSnap.size;
  const salesSnap = await getDocs(collection(db, "sales"));
  totalSales.textContent = salesSnap.size;
  const usersSnap = await getDocs(collection(db, "users"));
  totalUsers.textContent = usersSnap.size;

  // today sales sum
  let todayTotal = 0;
  const todayStr = new Date().toDateString();
  salesSnap.forEach(s => {
    const sd = s.data();
    const dt = sd.createdAt?.toDate?.();
    if (dt?.toDateString?.() === todayStr) todayTotal += Number(sd.total || 0);
  });
  todaySales.textContent = todayTotal.toFixed(2);
}

/* recent sales list */
async function loadSales() {
  salesList.innerHTML = 'Loading...';
  try {
    const q = query(collection(db, "sales"), orderBy("createdAt", "desc"), limit(8));
    const snap = await getDocs(q);
    salesList.innerHTML = '';
    snap.forEach(s => {
      const d = s.data();
      const el = document.createElement('div');
      el.className = 'smallmuted';
      el.innerHTML = `Invoice ${s.id.slice(0,6)} — ₹${Number(d.total || 0).toFixed(2)} <div class="smallmuted">${d.createdAt?.toDate?.().toLocaleString() || ''}</div>`;
      salesList.appendChild(el);
    });
  } catch (e) {
    salesList.innerHTML = 'Failed to load';
    console.error(e);
  }
}

/* Excel upload (browser) */
uploadExcelBtn.addEventListener('click', async () => {
  const f = excelFileInput.files[0];
  if (!f) return alert('Select Excel file first');
  try {
    const buf = await f.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const sheet = wb.SheetNames[0];
    const json = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { defval: '' });
    if (!json.length) return alert('No rows found');
    const batch = writeBatch(db);
    json.forEach(row => {
      // normalize keys
      const r = {};
      Object.keys(row).forEach(k => r[k.trim().toLowerCase()] = row[k]);
      const sku = (r['sku'] || r['product code'] || '').toString().trim();
      const name = (r['name'] || r['product name'] || '').toString().trim();
      const price = Number(r['price'] || r['mrp'] || 0);
      const stock = parseInt(r['stock'] || r['qty'] || 0) || 0;
      if (!sku || !name) return;
      const ref = doc(db, "products", sku);
      batch.set(ref, { sku, name, price, stock, updatedAt: serverTimestamp() }, { merge: true });
    });
    await batch.commit();
    alert('Excel imported successfully');
    excelFileInput.value = '';
    await loadProducts();
    await loadStats();
  } catch (e) {
    console.error(e); alert('Excel import failed: ' + e.message);
  }
});
