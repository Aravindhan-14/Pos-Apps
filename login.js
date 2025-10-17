// auth.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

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

const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const loginBtn = document.getElementById('loginBtn');
const signupBtn = document.getElementById('signupBtn');

signupBtn.addEventListener('click', async () => {
  const email = emailInput.value.trim();
  const pwd = passwordInput.value.trim();
  if (!email || !pwd) return alert('Enter email + password');
  try {
    const uc = await createUserWithEmailAndPassword(auth, email, pwd);
    // create default user doc (cashier)
    await setDoc(doc(db, "users", uc.user.uid), { role: "cashier", email });
    alert('Signup success — default role: cashier. Admin can change role in Firestore.');
  } catch (e) {
    alert(e.message);
  }
});

loginBtn.addEventListener('click', async () => {
  const email = emailInput.value.trim();
  const pwd = passwordInput.value.trim();
  if (!email || !pwd) return alert('Enter email + password');
  try {
    await signInWithEmailAndPassword(auth, email, pwd);
    // onAuthStateChanged handler will redirect
  } catch (e) {
    alert(e.message);
  }
});

onAuthStateChanged(auth, async (user) => {
  if (!user) return;
  try {
    const ud = await getDoc(doc(db, "users", user.uid));
    if (!ud.exists()) {
      await setDoc(doc(db, "users", user.uid), { role: "cashier", email: user.email });
      alert("New user created → Cashier");
      window.location.href = "pos.html";
      return;
    }
    const role = ud.data().role || "cashier";
    if (role === "admin") {
      alert("Welcome Admin!");
      window.location.href = "admin.html";
    } else if (role === "cashier") {
      alert("Welcome Cashier!");
      window.location.href = "pos.html";
    } else {
      alert("Role not recognized, defaulting to cashier.");
      window.location.href = "pos.html";
    }
  } catch (e) {
    console.error(e);
    alert("Error reading user role: " + e.message);
  }
});
