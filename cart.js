// ============================================================
// cart.js — Carrinho híbrido: localStorage (anônimo) + Firebase (logado)
// ============================================================

import { auth, onAuthStateChanged, API } from "./firebase.js";

(function () {
  const CART_KEY = "safayCarrinhoOficial";

  // ── localStorage helpers ───────────────────────────────────
  function getCartLocal() {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
  }

  function setCartLocal(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }

  // ── Firebase cart sync ─────────────────────────────────────
  let currentUser = null;

  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    if (user) {
      await syncCartToFirebase();
    }
    updateCart();
  });

  // Quando usuário loga: manda carrinho local para o Firebase
  async function syncCartToFirebase() {
    const local = getCartLocal();
    if (local.length === 0) return;
    try {
      const items = local.map((i) => ({
        productId: i.productId || String(i.id),
        variantId: i.variantId || String(i.id),
        quantity:  Number(i.quantity),
      }));
      await API.saveCart({ items });
      setCartLocal([]); // limpa local após sync
    } catch (e) {
      console.warn("Sync cart failed:", e.message);
    }
  }

  // ── Formatação ─────────────────────────────────────────────
  function formatMoney(v) {
    return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  // ── Renderiza UI ───────────────────────────────────────────
  function updateCart() {
    const cart = getCartLocal();
    const total = cart.reduce((s, i) => s + Number(i.price) * Number(i.quantity), 0);
    const qty   = cart.reduce((s, i) => s + Number(i.quantity), 0);

    const el = (id) => document.getElementById(id);
    if (el("cart-count"))        el("cart-count").textContent = qty;
    if (el("cart-title-count"))  el("cart-title-count").textContent = qty;
    if (el("cart-total"))        el("cart-total").textContent = formatMoney(total);
    if (el("cart-installments")) el("cart-installments").textContent = `ou até 3x de ${formatMoney(total / 3)}`;

    const cartItems = el("cart-items");
    if (!cartItems) return;

    if (cart.length === 0) {
      cartItems.innerHTML = `<p class="empty-cart">Seu carrinho está vazio.</p>`;
      return;
    }

    cartItems.innerHTML = cart.map((item, index) => `
      <div class="cart-item">
        <img src="${item.imageUrl || "img/logo-safay.png"}" alt="${item.name}">
        <div class="cart-item-info">
          <h3>${item.name} <span>(${item.size || ""})</span></h3>
          <strong>${formatMoney(item.price)}</strong>
          <div class="qty-control">
            <button onclick="alterarQuantidade(${index}, -1)">-</button>
            <span>${item.quantity}</span>
            <button onclick="alterarQuantidade(${index}, 1)">+</button>
          </div>
        </div>
        <button class="remove-item" onclick="removerItem(${index})">🗑</button>
      </div>
    `).join("");
  }

  // ── Adicionar produto (chamado por script.js) ──────────────
  function addToCart(product) {
    const cart = getCartLocal();
    const key  = `${product.id}-${product.variantId || product.size}`;
    const existing = cart.find(
      (i) => `${i.id}-${i.variantId || i.size}` === key
    );

    if (existing) {
      existing.quantity += 1;
    } else {
      cart.push({
        id:        product.id,
        productId: product.productId || String(product.id),
        variantId: product.variantId || String(product.id),
        name:      product.name,
        price:     Number(product.price),
        imageUrl:  product.imageUrl || "",
        size:      product.size || "",
        quantity:  1,
      });
    }

    setCartLocal(cart);

    // Sincroniza com Firebase se logado
    if (currentUser) {
      const items = cart.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity:  Number(i.quantity),
      }));
      API.saveCart({ items }).catch(console.warn);
    }

    updateCart();
    openCart();
  }

  function changeQuantity(index, amount) {
    const cart = getCartLocal();
    if (!cart[index]) return;
    cart[index].quantity += amount;
    if (cart[index].quantity <= 0) cart.splice(index, 1);
    setCartLocal(cart);

    if (currentUser) {
      const items = cart.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity }));
      API.saveCart({ items }).catch(console.warn);
    }
    updateCart();
  }

  function removeItem(index) {
    const cart = getCartLocal();
    if (!cart[index]) return;

    if (currentUser) {
      const item = cart[index];
      API.removeCartItem({ productId: item.productId, variantId: item.variantId }).catch(console.warn);
    }

    cart.splice(index, 1);
    setCartLocal(cart);
    updateCart();
  }

  function openCart() {
    updateCart();
    document.getElementById("cart-overlay")?.classList.add("active");
    document.getElementById("cart-panel")?.classList.add("active");
  }

  function closeCart() {
    document.getElementById("cart-overlay")?.classList.remove("active");
    document.getElementById("cart-panel")?.classList.remove("active");
  }

  // ── API pública ────────────────────────────────────────────
  window.adicionarProdutoNoCarrinho = addToCart;
  window.atualizarCarrinho          = updateCart;
  window.alterarQuantidade          = changeQuantity;
  window.removerItem                = removeItem;
  window.abrirCarrinho              = openCart;
  window.fecharCarrinho             = closeCart;
  window.getCartLocal               = getCartLocal;
  window.setCartLocal               = setCartLocal;

  document.addEventListener("DOMContentLoaded", updateCart);
  window.addEventListener("pageshow", updateCart);
})();
