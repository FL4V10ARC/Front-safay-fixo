// ============================================================
// pagamento.js — Checkout via Firebase checkoutFromCart
// ============================================================

import { auth, onAuthStateChanged, API } from "./firebase.js";

// ── Formatação ─────────────────────────────────────────────
function formatarPreco(v) {
  return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function buscarCarrinho() {
  try { return JSON.parse(localStorage.getItem("safayCarrinhoOficial")) || []; } catch { return []; }
}

function salvarCarrinho(cart) {
  localStorage.setItem("safayCarrinhoOficial", JSON.stringify(cart));
}

// ── Renderiza resumo do carrinho ────────────────────────────
function renderizarResumo() {
  const carrinho      = buscarCarrinho();
  const resumoItens   = document.getElementById("resumo-itens");
  const subtotalEl    = document.getElementById("resumo-subtotal");
  const totalEl       = document.getElementById("resumo-total");
  const freteEl       = document.getElementById("resumo-frete");
  const vazioEl       = document.getElementById("carrinho-vazio");
  const checkoutBtn   = document.getElementById("btn-finalizar");

  if (!resumoItens) return;

  if (carrinho.length === 0) {
    resumoItens.innerHTML = "";
    vazioEl?.classList.remove("hidden");
    if (checkoutBtn) checkoutBtn.disabled = true;
    if (subtotalEl)  subtotalEl.textContent = formatarPreco(0);
    if (totalEl)     totalEl.textContent    = formatarPreco(0);
    return;
  }

  vazioEl?.classList.add("hidden");
  if (checkoutBtn) checkoutBtn.disabled = false;

  let subtotal = 0;
  resumoItens.innerHTML = "";

  carrinho.forEach((item, index) => {
    subtotal += Number(item.price) * Number(item.quantity);
    resumoItens.innerHTML += `
      <div class="resumo-produto">
        <img src="${item.imageUrl || "img/logo-safay.png"}" alt="${item.name}">
        <div class="resumo-produto-info">
          <h3>${item.name} <span>(${item.size || ""})</span></h3>
          <strong>${formatarPreco(item.price)}</strong>
          <div class="resumo-quantidade">
            <button type="button" onclick="alterarQuantidadePagamento(${index}, -1)">-</button>
            <span>${item.quantity}</span>
            <button type="button" onclick="alterarQuantidadePagamento(${index}, 1)">+</button>
          </div>
        </div>
        <button type="button" class="resumo-remover" onclick="removerProdutoPagamento(${index})">🗑</button>
      </div>
    `;
  });

  const frete = 0; // Grátis por padrão; ajuste conforme entrega
  if (subtotalEl) subtotalEl.textContent = formatarPreco(subtotal);
  if (freteEl)    freteEl.textContent    = frete === 0 ? "Grátis" : formatarPreco(frete);
  if (totalEl)    totalEl.textContent    = formatarPreco(subtotal + frete);
}

window.alterarQuantidadePagamento = (index, amount) => {
  const cart = buscarCarrinho();
  if (!cart[index]) return;
  cart[index].quantity += amount;
  if (cart[index].quantity <= 0) cart.splice(index, 1);
  salvarCarrinho(cart);
  renderizarResumo();
  if (window.atualizarCarrinho) window.atualizarCarrinho();
};

window.removerProdutoPagamento = (index) => {
  const cart = buscarCarrinho();
  if (!cart[index]) return;
  cart.splice(index, 1);
  salvarCarrinho(cart);
  renderizarResumo();
  if (window.atualizarCarrinho) window.atualizarCarrinho();
};

// ── Tipo de entrega ─────────────────────────────────────────
let tipoEntrega = "RETIRADA";

document.querySelectorAll('input[name="entrega"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    tipoEntrega = radio.value;
    const enderecoForm = document.getElementById("endereco-form");
    if (enderecoForm) {
      enderecoForm.classList.toggle("hidden", tipoEntrega === "RETIRADA");
    }
  });
});

// ── Checkout ────────────────────────────────────────────────
document.getElementById("btn-finalizar")?.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) {
    localStorage.setItem("safayRedirectDepoisLogin", "pagamento.html");
    window.location.href = "login.html";
    return;
  }

  const carrinho = buscarCarrinho();
  if (carrinho.length === 0) {
    alert("Seu carrinho está vazio.");
    return;
  }

  const btnFinalizar = document.getElementById("btn-finalizar");
  btnFinalizar.disabled = true;
  btnFinalizar.textContent = "Processando...";

  // Monta endereço se necessário
  let deliveryAddress = {};
  if (tipoEntrega === "ENTREGA") {
    const rua    = document.getElementById("rua")?.value.trim() || "";
    const numero = document.getElementById("numero")?.value.trim() || "";
    const bairro = document.getElementById("bairro")?.value.trim() || "";
    const cidade = document.getElementById("cidade")?.value.trim() || "Manaus";
    const estado = document.getElementById("estado")?.value.trim() || "AM";

    if (!rua || !numero || !bairro) {
      alert("Preencha o endereço de entrega.");
      btnFinalizar.disabled = false;
      btnFinalizar.textContent = "FINALIZAR COMPRA";
      return;
    }
    deliveryAddress = { rua, numero, bairro, cidade, estado };
  }

  const metodoPagamento = document.querySelector('input[name="pagamento"]:checked')?.value || "PIX";
  const observacoes     = document.getElementById("observacoes")?.value.trim() || "";

  try {
    // Salva carrinho local no Firebase antes do checkout
    const items = carrinho.map((i) => ({
      productId: i.productId || String(i.id),
      variantId: i.variantId || String(i.id),
      quantity:  Number(i.quantity),
    }));
    await API.saveCart({ items });

    // Realiza o checkout atomicamente
    const { data } = await API.checkoutFromCart({
      deliveryType: tipoEntrega,
      deliveryFee: 0,
      deliveryAddress,
      notes: `Pagamento: ${metodoPagamento}. ${observacoes}`.trim(),
    });

    // Limpa carrinho local
    salvarCarrinho([]);
    if (window.atualizarCarrinho) window.atualizarCarrinho();

    // Redireciona para confirmação
    window.location.href = `pedido-confirmado.html?id=${data.orderId}`;
  } catch (err) {
    console.error("Erro no checkout:", err);
    const msg = err.message?.includes("Estoque insuficiente")
      ? err.message
      : "Erro ao finalizar pedido. Tente novamente.";
    alert(msg);
    btnFinalizar.disabled = false;
    btnFinalizar.textContent = "FINALIZAR COMPRA";
  }
});

// ── Init ───────────────────────────────────────────────────
onAuthStateChanged(auth, (user) => {
  const loginAviso = document.getElementById("login-aviso");
  const btnFinalizar = document.getElementById("btn-finalizar");
  if (loginAviso) loginAviso.classList.toggle("hidden", !!user);
  if (btnFinalizar && !user) {
    btnFinalizar.textContent = "ENTRAR PARA FINALIZAR";
  }
});

document.addEventListener("DOMContentLoaded", renderizarResumo);
