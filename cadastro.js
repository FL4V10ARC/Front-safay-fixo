// ============================================================
// cadastro.js — Cadastro com Firebase Auth + syncCustomerProfile
// ============================================================

import {
  auth,
  createUserWithEmailAndPassword,
  API,
} from "./firebase.js";

const cadastroForm       = document.getElementById("cadastro-form");
const nomeInput          = document.getElementById("nome");
const emailInput         = document.getElementById("email");
const telefoneInput      = document.getElementById("telefone");
const senhaInput         = document.getElementById("senha");
const confirmarSenhaInput= document.getElementById("confirmar-senha");
const nomeError          = document.getElementById("nome-error");
const emailError         = document.getElementById("email-error");
const telefoneError      = document.getElementById("telefone-error");
const senhaError         = document.getElementById("senha-error");
const confirmarError     = document.getElementById("confirmar-error");
const toggleSenha        = document.getElementById("toggle-senha");
const toggleConfirmar    = document.getElementById("toggle-confirmar");
const senhaRequisitos    = document.getElementById("senha-requisitos");
const reqMinuscula       = document.getElementById("req-minuscula");
const reqMaiuscula       = document.getElementById("req-maiuscula");
const reqEspecial        = document.getElementById("req-especial");
const reqNumeros         = document.getElementById("req-numeros");
const btnSubmit          = cadastroForm?.querySelector("button[type='submit']");

function validarEmail(email) {
  return /^[^\s@]+@(gmail|hotmail|outlook|yahoo|icloud|live)\.com$/i.test(email);
}

function aplicarMascaraTelefone(valor) {
  valor = valor.replace(/\D/g, "").slice(0, 11);
  if (valor.length <= 2) return valor;
  if (valor.length <= 7) return `(${valor.slice(0, 2)}) ${valor.slice(2)}`;
  return `(${valor.slice(0, 2)}) ${valor.slice(2, 7)}-${valor.slice(7)}`;
}

function validarTelefone(telefone) {
  const n = telefone.replace(/\D/g, "");
  return /^92\d{9}$/.test(n); // Manaus: 92 + 9 dígitos
}

function verificarSenha(senha) {
  return {
    minuscula: /[a-z]/.test(senha),
    maiuscula: /[A-Z]/.test(senha),
    especial:  /[^A-Za-z0-9]/.test(senha),
    numeros:   (senha.match(/\d/g) || []).length >= 4,
  };
}

function atualizarItem(el, ok) {
  if (!el) return;
  const span = el.querySelector("span");
  el.classList.toggle("ok", ok);
  el.classList.toggle("erro", !ok);
  if (span) span.textContent = ok ? "✓" : "✕";
}

function atualizarRequisitosSenha() {
  const r = verificarSenha(senhaInput.value);
  atualizarItem(reqMinuscula, r.minuscula);
  atualizarItem(reqMaiuscula, r.maiuscula);
  atualizarItem(reqEspecial,  r.especial);
  atualizarItem(reqNumeros,   r.numeros);
  return Object.values(r).every(Boolean);
}

function mostrarErro(input, error, msg) {
  input?.classList.add("input-error");
  if (error) error.textContent = msg;
}

function limparErro(input, error) {
  input?.classList.remove("input-error");
  if (error) error.textContent = "";
}

function setLoading(loading) {
  if (!btnSubmit) return;
  btnSubmit.disabled = loading;
  btnSubmit.textContent = loading ? "Cadastrando..." : "Criar conta";
}

function mensagemFirebase(code) {
  const mapa = {
    "auth/email-already-in-use":   "Este e-mail já está cadastrado.",
    "auth/weak-password":          "Senha muito fraca.",
    "auth/network-request-failed": "Sem conexão. Verifique sua internet.",
    "auth/invalid-email":          "E-mail inválido.",
  };
  return mapa[code] || "Erro ao cadastrar. Tente novamente.";
}

// ── Eventos de formatação e validação ────────────────────────
telefoneInput?.addEventListener("input", () => {
  telefoneInput.value = aplicarMascaraTelefone(telefoneInput.value);
});

senhaInput?.addEventListener("input", () => {
  atualizarRequisitosSenha();
  senhaRequisitos?.classList.toggle("ativo", senhaInput.value.length > 0);
});

senhaInput?.addEventListener("focus", () => {
  if (senhaInput.value.length > 0) senhaRequisitos?.classList.add("ativo");
});

senhaInput?.addEventListener("blur", () => {
  setTimeout(() => senhaRequisitos?.classList.remove("ativo"), 150);
});

toggleSenha?.addEventListener("click", () => {
  senhaInput.type = senhaInput.type === "password" ? "text" : "password";
});

toggleConfirmar?.addEventListener("click", () => {
  confirmarSenhaInput.type = confirmarSenhaInput.type === "password" ? "text" : "password";
});

// ── Submit ────────────────────────────────────────────────────
cadastroForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const nome           = nomeInput.value.trim();
  const email          = emailInput.value.trim();
  const telefone       = telefoneInput.value.trim();
  const senha          = senhaInput.value;
  const confirmarSenha = confirmarSenhaInput.value;

  let valido = true;

  // Limpar erros
  [nomeInput, emailInput, telefoneInput, senhaInput, confirmarSenhaInput].forEach(
    (i, idx) => limparErro(i, [nomeError, emailError, telefoneError, senhaError, confirmarError][idx])
  );

  if (!nome) { mostrarErro(nomeInput, nomeError, "O nome é obrigatório."); valido = false; }
  if (!email) { mostrarErro(emailInput, emailError, "O e-mail é obrigatório."); valido = false; }
  else if (!validarEmail(email)) { mostrarErro(emailInput, emailError, "Digite um e-mail válido."); valido = false; }

  if (!telefone) { mostrarErro(telefoneInput, telefoneError, "O telefone é obrigatório."); valido = false; }
  else if (!validarTelefone(telefone)) { mostrarErro(telefoneInput, telefoneError, "Digite um telefone válido de Manaus."); valido = false; }

  if (!senha) { mostrarErro(senhaInput, senhaError, "A senha é obrigatória."); valido = false; }
  else if (!atualizarRequisitosSenha()) { mostrarErro(senhaInput, senhaError, "A senha não atende os requisitos."); valido = false; }

  if (!confirmarSenha) { mostrarErro(confirmarSenhaInput, confirmarError, "Confirme sua senha."); valido = false; }
  else if (senha !== confirmarSenha) { mostrarErro(confirmarSenhaInput, confirmarError, "As senhas não coincidem."); valido = false; }

  if (!valido) return;

  setLoading(true);
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, senha);

    // Sincroniza perfil no Firestore via Cloud Function
    await API.syncCustomerProfile({
      name:     nome,
      email:    email,
      phone:    telefone.replace(/\D/g, ""),
      provider: "email_password",
    });

    localStorage.setItem("safayLogado", "true");
    localStorage.setItem("safayUsuario", JSON.stringify({ nome, email }));

    window.location.href = "meus-pedidos.html";
  } catch (err) {
    mostrarErro(emailInput, emailError, mensagemFirebase(err.code));
  } finally {
    setLoading(false);
  }
});
