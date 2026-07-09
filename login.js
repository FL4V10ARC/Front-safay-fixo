// ============================================================
// login.js — Autenticação com Firebase Auth
// ============================================================

import {
  auth,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  API,
} from "./firebase.js";

const loginForm      = document.getElementById("login-form");
const emailInput     = document.getElementById("email");
const emailError     = document.getElementById("email-error");
const senhaInput     = document.getElementById("senha");
const togglePassword = document.getElementById("toggle-password");
const btnGoogle      = document.getElementById("btn-google");
const btnSubmit      = loginForm?.querySelector("button[type='submit']");

function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(email);
}

function mostrarErro(input, errorEl, msg) {
  input.classList.add("input-error");
  if (errorEl) errorEl.textContent = msg;
}

function limparErro(input, errorEl) {
  input.classList.remove("input-error");
  if (errorEl) errorEl.textContent = "";
}

function setLoading(loading) {
  if (!btnSubmit) return;
  btnSubmit.disabled = loading;
  btnSubmit.textContent = loading ? "Entrando..." : "Entrar";
}

function mensagemFirebase(code) {
  const mapa = {
    "auth/invalid-credential":      "E-mail ou senha incorretos.",
    "auth/user-not-found":          "Usuário não encontrado.",
    "auth/wrong-password":          "Senha incorreta.",
    "auth/too-many-requests":       "Muitas tentativas. Aguarde e tente novamente.",
    "auth/network-request-failed":  "Sem conexão. Verifique sua internet.",
    "auth/user-disabled":           "Esta conta foi desativada.",
  };
  return mapa[code] || "Erro ao entrar. Tente novamente.";
}

async function posLogin(user) {
  try {
    await API.syncCustomerProfile({
      name:     user.displayName || "",
      email:    user.email || "",
      photoURL: user.photoURL || "",
      provider: user.providerData?.[0]?.providerId === "google.com"
                  ? "google.com"
                  : "email_password",
    });
  } catch (_) {}

  localStorage.setItem("safayLogado", "true");
  localStorage.setItem(
    "safayUsuario",
    JSON.stringify({ nome: user.displayName || user.email, email: user.email })
  );

  const destino = localStorage.getItem("safayRedirectDepoisLogin") || "meus-pedidos.html";
  localStorage.removeItem("safayRedirectDepoisLogin");
  window.location.href = destino;
}

loginForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = emailInput.value.trim();
  const senha = senhaInput.value;
  let valido = true;

  if (!validarEmail(email)) {
    mostrarErro(emailInput, emailError, "Digite um e-mail válido.");
    valido = false;
  } else {
    limparErro(emailInput, emailError);
  }

  if (!senha) {
    senhaInput.classList.add("input-error");
    valido = false;
  } else {
    senhaInput.classList.remove("input-error");
  }

  if (!valido) return;

  setLoading(true);
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, senha);
    await posLogin(user);
  } catch (err) {
    mostrarErro(emailInput, emailError, mensagemFirebase(err.code));
  } finally {
    setLoading(false);
  }
});

btnGoogle?.addEventListener("click", async () => {
  const provider = new GoogleAuthProvider();
  try {
    const { user } = await signInWithPopup(auth, provider);
    await posLogin(user);
  } catch (err) {
    if (err.code !== "auth/popup-closed-by-user") alert(mensagemFirebase(err.code));
  }
});

togglePassword?.addEventListener("click", () => {
  const hidden = senhaInput.type === "password";
  senhaInput.type = hidden ? "text" : "password";
  togglePassword.classList.toggle("showing", hidden);
});

emailInput?.addEventListener("input", () => {
  const v = emailInput.value.trim();
  if (!v) { limparErro(emailInput, emailError); return; }
  if (!validarEmail(v)) mostrarErro(emailInput, emailError, "Formato de e-mail inválido.");
  else limparErro(emailInput, emailError);
});

senhaInput?.addEventListener("input", () => {
  if (senhaInput.value) senhaInput.classList.remove("input-error");
});
