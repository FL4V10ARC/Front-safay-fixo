// ============================================================
// script.js — Produtos dinâmicos via Firebase getProducts
// ============================================================

import { API, auth, onAuthStateChanged, signOut, getCurrentUser } from "./firebase.js";

// ── Fallback offline ───────────────────────────────────────
window.produtosPadrao = [
  { id: "local-1", name: "Vestido Indiano",        price: 150.00, imageUrl: "img/vestido-indiano.png", imageClass: "img-vestido-indiano",   sizes: ["Sortido, P", "Sortido, M", "Sortido, G"] },
  { id: "local-2", name: "Camisa Brasil Canelada", price:  60.00, imageUrl: "img/camisa-brasil.png",  imageClass: "img-camisa-brasil",      sizes: ["Verde, P", "Verde, M", "Verde, G"] },
  { id: "local-3", name: "Vestido Farm",           price: 120.00, imageUrl: "img/vestido-farm.png",   imageClass: "img-vestido-farm",       sizes: ["Estampado, P", "Estampado, M", "Estampado, G"] },
  { id: "local-4", name: "Blusa Ombro a Ombro",   price:  69.90, imageUrl: "img/blusa-ombro.png",    imageClass: "img-blusa-ombro",        sizes: ["Branco, P", "Branco, M", "Branco, G"] },
  { id: "local-5", name: "Vestido Nicolle",        price:  99.99, imageUrl: "img/vestido-nicolle.png",imageClass: "img-vestido-nicolle",    sizes: ["Azul, P", "Azul, M", "Azul, G"] },
  { id: "local-6", name: "Perfume Royal Amber",    price: 300.00, imageUrl: "img/perfume.png",        imageClass: "img-perfume",            sizes: ["100ml"] },
];

// ── Utilitários ────────────────────────────────────────────
function formatarPreco(v) {
  return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function usuarioEstaLogado() {
  return localStorage.getItem("safayLogado") === "true";
}

// ── Protege "Meus Pedidos" ─────────────────────────────────
function protegerLinksMeusPedidos() {
  document.querySelectorAll('a[href="meus-pedidos.html"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      if (!usuarioEstaLogado()) {
        e.preventDefault();
        localStorage.setItem("safayRedirectDepoisLogin", "meus-pedidos.html");
        window.location.href = "login.html";
      }
    });
  });
}

// ── Renderiza produtos (formato Firebase ou fallback) ──────
function renderizarProdutos(produtos) {
  const container = document.getElementById("produtos");
  if (!container) return;
  container.innerHTML = "";

  produtos.forEach((produto) => {
    // Produto do Firebase tem variants[] com { id, size, color, price, stock }
    const variants = produto.variants || [];
    const options = variants.length
      ? variants.map((v) => `<option value="${v.id}" data-price="${v.price}" data-color="${v.color}" data-size="${v.size}">${v.color}, ${v.size}</option>`).join("")
      : (produto.sizes || []).map((s) => `<option value="${s}">${s}</option>`).join("");

    const preco = variants[0]?.price ?? produto.price ?? produto.basePrice ?? 0;
    const img   = produto.coverImage || produto.imageUrl || "img/logo-safay.png";
    const id    = produto.id;

    container.innerHTML += `
      <div class="product-card" id="produto-${id}">
        <div class="product-image-area">
          <div class="product-photo-box">
            <img class="${produto.imageClass || ''}" src="${img}" alt="${produto.name}">
          </div>
          <div class="product-options">
            <label>Cor/Tamanho</label>
            <select class="size-select" id="size-${id}">${options}</select>
            <button class="add-cart-btn" onclick="adicionarAoCarrinho('${id}')">Adicionar ao Carrinho</button>
          </div>
        </div>
        <h3>${produto.name}</h3>
        <p class="price">${formatarPreco(preco)}</p>
        <p class="installments">3x de ${formatarPreco(preco / 3)} sem juros</p>
        <button onclick="mostrarOpcoes('${id}')">COMPRAR</button>
      </div>
    `;
  });

  // Guarda referência global para adicionarAoCarrinho
  window._produtosCarregados = produtos;
}

// ── Ações dos cards ────────────────────────────────────────
window.mostrarOpcoes = function (id) {
  document.querySelectorAll(".product-card").forEach((card) => {
    if (card.id !== `produto-${id}`) card.classList.remove("show-options");
  });
  document.getElementById(`produto-${id}`)?.classList.toggle("show-options");
};

window.adicionarAoCarrinho = function (id) {
  const produtos = window._produtosCarregados || window.produtosPadrao;
  const produto  = produtos.find((p) => String(p.id) === String(id));
  const select   = document.getElementById(`size-${id}`);
  if (!produto || !select) return;

  const selected = select.options[select.selectedIndex];
  const variantId = selected?.value;
  const price    = selected?.dataset.price
    ? Number(selected.dataset.price)
    : (produto.price || produto.basePrice || 0);
  const sizeLabel = selected?.dataset.size
    ? `${selected.dataset.color || ""}, ${selected.dataset.size}`
    : (selected?.text || "");

  window.adicionarProdutoNoCarrinho({
    id:        produto.id,
    productId: produto.id,
    variantId: variantId || produto.id,
    name:      produto.name,
    price,
    imageUrl:  produto.coverImage || produto.imageUrl || "",
    size:      sizeLabel,
  });

  document.getElementById(`produto-${id}`)?.classList.remove("show-options");
};

// ── Carousel ───────────────────────────────────────────────
window.scrollCarousel = function (id, direction) {
  const el = document.getElementById(id);
  if (el) el.scrollBy({ left: el.clientWidth * 0.8 * direction, behavior: "smooth" });
};

// ── Carrega produtos do Firebase ───────────────────────────
async function carregarProdutos(filtros = {}) {
  const container = document.getElementById("produtos");
  if (container) container.innerHTML = `<p style="padding:1rem;color:#aaa;">Carregando produtos...</p>`;
  try {
    const { data } = await API.getProducts({ active: true, limit: 20, ...filtros });
    const produtos = data.products || [];
    if (produtos.length === 0) {
      renderizarProdutos(window.produtosPadrao);
    } else {
      renderizarProdutos(produtos);
    }
  } catch (err) {
    console.warn("Firebase offline, usando fallback:", err.message);
    renderizarProdutos(window.produtosPadrao);
  }
}

// ── Barra de busca ─────────────────────────────────────────
function iniciarBusca() {
  const input = document.querySelector(".search-input");
  const btn   = document.querySelector(".search-btn");
  if (!input) return;

  const buscar = async () => {
    const termo = input.value.trim().toLowerCase();
    const todos = window._produtosCarregados || window.produtosPadrao;
    if (!termo) { renderizarProdutos(todos); return; }
    renderizarProdutos(todos.filter((p) => p.name.toLowerCase().includes(termo)));
  };

  btn?.addEventListener("click", buscar);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") buscar(); });
}

// ── Navbar: estado de login ────────────────────────────────
function atualizarNavAuth(user) {
  const linkLogin = document.querySelector('a[href="login.html"]');
  if (!linkLogin) return;

  if (user) {
    linkLogin.textContent = "SAIR";
    linkLogin.href = "#";
    linkLogin.addEventListener("click", async (e) => {
      e.preventDefault();
      await signOut(auth);
      localStorage.removeItem("safayLogado");
      localStorage.removeItem("safayUsuario");
      window.location.href = "index.html";
    });
  } else {
    linkLogin.textContent = "LOGIN / CADASTRE-SE";
    linkLogin.href = "login.html";
  }
}

// ── Init ───────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  protegerLinksMeusPedidos();
  iniciarBusca();

  // Atualiza navbar com estado de auth
  onAuthStateChanged(auth, atualizarNavAuth);

  // Descobre contexto: categoria na URL ou página inicial
  const params     = new URLSearchParams(window.location.search);
  const categoria  = params.get("categoria");

  // Só carrega produtos se houver container #produtos
  if (document.getElementById("produtos")) {
    if (categoria) {
      await carregarProdutos({ categoryName: categoria });
    } else {
      await carregarProdutos({ featured: true }); // página inicial: destaque
    }
  }

  if (window.atualizarCarrinho) window.atualizarCarrinho();
});
