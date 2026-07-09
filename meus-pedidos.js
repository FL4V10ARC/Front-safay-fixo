// ============================================================
// meus-pedidos.js — Lista pedidos do usuário logado
// ============================================================

import { auth, onAuthStateChanged, API } from "./firebase.js";

const container = document.getElementById("pedidos-container");
const loadingEl = document.getElementById("pedidos-loading");
const semPedidos= document.getElementById("sem-pedidos");

// Mapa de status → label PT-BR e cor
const STATUS = {
  PENDENTE:      { label: "Pendente",       cor: "#f59e0b" },
  PAGO:          { label: "Pago",           cor: "#10b981" },
  EM_PREPARACAO: { label: "Em preparação",  cor: "#6366f1" },
  EM_ENTREGA:    { label: "Em entrega",     cor: "#3b82f6" },
  FINALIZADO:    { label: "Finalizado",     cor: "#22c55e" },
  CANCELADO:     { label: "Cancelado",      cor: "#ef4444" },
};

function formatarPreco(v) {
  return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarData(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts._seconds * 1000);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function renderizarPedidos(pedidos) {
  if (!container) return;

  if (pedidos.length === 0) {
    loadingEl?.remove();
    semPedidos?.classList.remove("hidden");
    return;
  }

  loadingEl?.remove();
  container.innerHTML = "";

  pedidos.forEach((pedido) => {
    const st = STATUS[pedido.status] || { label: pedido.status, cor: "#888" };
    const itens = (pedido.items || [])
      .map((i) => `<li>${i.quantity}× ${i.productName} <span class="item-size">(${i.color || ""} ${i.size || ""})</span> — ${formatarPreco(i.subtotal)}</li>`)
      .join("");

    const tipoEntrega = pedido.deliveryType === "ENTREGA" ? "🚚 Entrega" : "🏪 Retirada na loja";

    container.innerHTML += `
      <div class="pedido-card">
        <div class="pedido-header">
          <span class="pedido-id">Pedido #${pedido.id.slice(-6).toUpperCase()}</span>
          <span class="pedido-status" style="background:${st.cor}">${st.label}</span>
        </div>
        <p class="pedido-data">📅 ${formatarData(pedido.createdAt)} · ${tipoEntrega}</p>
        <ul class="pedido-itens">${itens}</ul>
        <div class="pedido-footer">
          <strong>Total: ${formatarPreco(pedido.total)}</strong>
        </div>
      </div>
    `;
  });
}

async function carregarPedidos(user) {
  // Busca pedidos do usuário consultando via customerId
  // Como não há getOrdersByCustomer público, usamos o carrinho/checkout rastreado por uid
  // A UI filtra pedidos pelo uid no campo customerId via getOrders (admin-only),
  // portanto buscamos via Firestore diretamente com SDK client
  try {
    // Importa Firestore client SDK
    const { getFirestore, collection, query, where, orderBy, limit, getDocs } =
      await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");

    // Reutiliza o app já inicializado
    const { getApp } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
    const db = getFirestore(getApp());

    const q = query(
      collection(db, "orders"),
      where("customerId", "==", user.uid),
      orderBy("createdAt", "desc"),
      limit(20)
    );

    const snap = await getDocs(q);
    const pedidos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderizarPedidos(pedidos);
  } catch (err) {
    console.error("Erro ao carregar pedidos:", err);
    if (container) container.innerHTML = `<p class="pedidos-erro">Não foi possível carregar seus pedidos. Tente novamente.</p>`;
    loadingEl?.remove();
  }
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    localStorage.setItem("safayRedirectDepoisLogin", "meus-pedidos.html");
    window.location.href = "login.html";
    return;
  }
  carregarPedidos(user);
});
