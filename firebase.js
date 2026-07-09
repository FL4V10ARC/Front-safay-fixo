// ============================================================
// firebase.js — Configuração central do Firebase
// Safay Roupas e Variedades
// ============================================================
// @ts-nocheck
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  getFunctions,
  httpsCallable,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";

// ── Substitua pelos dados do seu projeto Firebase ──────────
const firebaseConfig = {
  apiKey: "AIzaSyBnkRJfCpxKxO2WCZG14jjFPxJvmyMGbs8",
  authDomain: "safay-system.firebaseapp.com",
  projectId: "safay-system",
  storageBucket: "safay-system.firebasestorage.app",
  messagingSenderId: "31806936753",
  appId: "1:31806936753:web:b19d8255aed391ef02f490",
};
// ───────────────────────────────────────────────────────────

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const functions = getFunctions(app, "southamerica-east1");

// ── Callable Functions ──────────────────────────────────────
const fn = (name) => httpsCallable(functions, name);

export const API = {
  // Produtos (público)
  getProducts: fn("getProducts"),
  getProductById: fn("getProductById"),

  // Carrinho (autenticado)
  getCart: fn("getCart"),
  saveCart: fn("saveCart"),
  updateCartItem: fn("updateCartItem"),
  removeCartItem: fn("removeCartItem"),
  clearCart: fn("clearCart"),
  checkoutFromCart: fn("checkoutFromCart"),

  // Pedidos
  createOrder: fn("createOrder"),

  // Usuário
  syncCustomerProfile: fn("syncCustomerProfile"),
};

// ── Auth helpers ────────────────────────────────────────────
export {
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
};

// ── Usuário atual reativo ────────────────────────────────────
// Qualquer módulo pode chamar getCurrentUser() e aguardar.
export function getCurrentUser() {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user);
    });
  });
}
