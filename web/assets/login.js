import { api, el, getNextParam, refreshMe, setActiveNav, setToast, wireHeaderAuth } from "./core.js";

let currentUser = null;

// Limpa os campos do formulário
function clearForms() {
  const loginUser = el("loginUser");
  const loginPass = el("loginPass");
  const regUser = el("regUser");
  const regPass = el("regPass");
  
  if (loginUser) loginUser.value = "";
  if (loginPass) loginPass.value = "";
  if (regUser) regUser.value = "";
  if (regPass) regPass.value = "";
}

async function doLogin() {
  const username = el("loginUser").value.trim();
  const password = el("loginPass").value;
  
  if (!username || !password) {
    throw new Error("Preencha usuário e senha");
  }
  
  await api("/api/auth/login", { 
    method: "POST", 
    body: { username, password } 
  });
}

async function doRegister() {
  const username = el("regUser").value.trim();
  const password = el("regPass").value;
  
  if (!username || !password) {
    throw new Error("Preencha usuário e senha");
  }
  
  if (password.length < 4) {
    throw new Error("A senha deve ter no mínimo 4 caracteres");
  }
  
  await api("/api/auth/register", { 
    method: "POST", 
    body: { username, password } 
  });
}

// Configura o formulário de login
function setupLoginForm(next) {
  const form = el("loginForm");
  if (!form) return;
  
  // Remove event listeners antigos
  const newForm = form.cloneNode(true);
  form.parentNode.replaceChild(newForm, form);
  
  newForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await doLogin();
      setToast("ok", "Login realizado com sucesso!");
      // Aguarda um momento para o toast aparecer
      setTimeout(() => {
        location.href = next;
      }, 100);
    } catch (err) {
      setToast("err", `Erro: ${err.message}`);
      // Limpa a senha em caso de erro
      const loginPass = el("loginPass");
      if (loginPass) loginPass.value = "";
    }
  });
}

// Configura o formulário de cadastro
function setupRegisterForm(next) {
  const form = el("registerForm");
  if (!form) return;
  
  // Remove event listeners antigos
  const newForm = form.cloneNode(true);
  form.parentNode.replaceChild(newForm, form);
  
  newForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await doRegister();
      setToast("ok", "Conta criada com sucesso!");
      // Aguarda um momento para o toast aparecer
      setTimeout(() => {
        location.href = next;
      }, 100);
    } catch (err) {
      setToast("err", `Erro: ${err.message}`);
      // Limpa os campos em caso de erro
      const regPass = el("regPass");
      if (regPass) regPass.value = "";
    }
  });
}

// Inicialização
(async function init() {
  // Mostra o ano no footer
  const yearEl = el("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  
  // Marca o link ativo
  setActiveNav("login");
  
  // Pega o usuário atual
  currentUser = await refreshMe();
  
  // Atualiza o header (botões de login/logout)
  wireHeaderAuth(currentUser);
  
  // Se já estiver logado, redireciona
  if (currentUser) {
    const next = getNextParam();
    location.href = next;
    return;
  }
  
  // Pega o parâmetro next
  const next = getNextParam();
  
  // Limpa os formulários
  clearForms();
  
  // Configura os formulários
  setupLoginForm(next);
  setupRegisterForm(next);
})();