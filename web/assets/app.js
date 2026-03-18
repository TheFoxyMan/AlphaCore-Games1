const API = "";

async function api(path, { method = "GET", body, isForm = false } = {}) {
  const headers = {};
  let payload;
  if (body != null && !isForm) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  } else {
    payload = body;
  }

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: payload,
    credentials: "include",
  });
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) {
    const err = typeof data === "object" && data ? data.error : "request_failed";
    throw Object.assign(new Error(err), { status: res.status, data });
  }
  return data;
}

const el = (id) => document.getElementById(id);

function setToast(type, msg) {
  const t = el("toast");
  t.classList.remove("hidden", "ok", "err");
  t.classList.add(type === "ok" ? "ok" : "err");
  t.textContent = msg;
  clearTimeout(setToast._to);
  setToast._to = setTimeout(() => t.classList.add("hidden"), 3200);
}

function showModal(title, bodyHtml) {
  el("modalTitle").textContent = title;
  el("modalBody").innerHTML = bodyHtml;
  el("modal").classList.remove("hidden");
  el("modal").setAttribute("aria-hidden", "false");
}
function closeModal() {
  el("modal").classList.add("hidden");
  el("modal").setAttribute("aria-hidden", "true");
}

el("modalClose").addEventListener("click", closeModal);
el("modal").addEventListener("click", (e) => {
  if (e.target.id === "modal") closeModal();
});

let currentUser = null;
let cachedGames = [];

function requireLogin(actionLabel = "fazer isso") {
  setToast("err", `Você precisa estar logado para ${actionLabel}.`);
  openAuthModal();
}

async function refreshMe() {
  const { user } = await api("/api/me");
  currentUser = user;

  const pill = el("userPill");
  const btnLogin = el("btnLogin");
  const btnLogout = el("btnLogout");

  if (currentUser) {
    pill.textContent = currentUser.isAdmin ? `admin` : currentUser.username;
    pill.classList.remove("hidden");
    btnLogin.classList.add("hidden");
    btnLogout.classList.remove("hidden");
  } else {
    pill.classList.add("hidden");
    btnLogin.classList.remove("hidden");
    btnLogout.classList.add("hidden");
  }
}

function openAuthModal() {
  const html = `
    <div class="row">
      <div class="panel-inner">
        <h3 class="subhead">Entrar</h3>
        <div class="field">
          <label>Usuário</label>
          <input id="loginUser" placeholder="admin ou seu usuário" />
        </div>
        <div class="field">
          <label>Senha</label>
          <input id="loginPass" type="password" placeholder="1234 (admin) ou sua senha" />
        </div>
        <button class="btn btn-primary" id="doLogin">Entrar</button>
      </div>
      <div class="panel-inner">
        <h3 class="subhead">Cadastro</h3>
        <div class="field">
          <label>Usuário</label>
          <input id="regUser" placeholder="ex: micro09" />
        </div>
        <div class="field">
          <label>Senha</label>
          <input id="regPass" type="password" placeholder="mín. 4 caracteres" />
        </div>
        <button class="btn" id="doRegister">Criar conta</button>
      </div>
    </div>
    <div class="hint" style="margin-top:10px;">
      Admin: usuário <b>admin</b>, senha <b>1234</b>.
    </div>
  `;
  showModal("Autenticação", html);

  const doLogin = el("doLogin");
  const doRegister = el("doRegister");

  doLogin.addEventListener("click", async () => {
    const username = el("loginUser").value.trim();
    const password = el("loginPass").value;
    try {
      await api("/api/auth/login", { method: "POST", body: { username, password } });
      await refreshMe();
      closeModal();
      setToast("ok", "Logado com sucesso.");
      await hydrateAll();
      route();
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });

  doRegister.addEventListener("click", async () => {
    const username = el("regUser").value.trim();
    const password = el("regPass").value;
    try {
      await api("/api/auth/register", { method: "POST", body: { username, password } });
      await refreshMe();
      closeModal();
      setToast("ok", "Conta criada e logada.");
      await hydrateAll();
      route();
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });
}

el("btnLogin").addEventListener("click", openAuthModal);
el("btnLogout").addEventListener("click", async () => {
  await api("/api/auth/logout", { method: "POST" });
  await refreshMe();
  setToast("ok", "Você saiu.");
  await hydrateAll();
  route();
});

function setActiveNav(routeName) {
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("active", a.dataset.route === routeName));
}

function showView(viewId) {
  ["viewStore", "viewLibrary", "viewProfile", "viewAdmin"].forEach((id) => el(id).classList.add("hidden"));
  el(viewId).classList.remove("hidden");
}

function gameCard(g, { showAdmin = false } = {}) {
  const hero = g.hero_image_path
    ? `<img src="${g.hero_image_path}" alt="${escapeHtml(g.name)}" />`
    : "";
  return `
    <div class="card" data-game-id="${g.id}">
      <div class="card-hero">${hero}</div>
      <div class="card-body">
        <div class="card-title">${escapeHtml(g.name)}</div>
        <div class="card-desc">${escapeHtml(g.description)}</div>
        <div class="card-actions">
          <button class="btn btn-primary" data-action="download">Baixar</button>
          <button class="btn" data-action="add">Adicionar</button>
          ${showAdmin ? `<button class="btn" data-action="edit">Editar</button><button class="btn btn-danger" data-action="delete">Deletar</button>` : ""}
        </div>
      </div>
    </div>
  `;
}

function libraryCard(g) {
  const hero = g.hero_image_path
    ? `<img src="${g.hero_image_path}" alt="${escapeHtml(g.name)}" />`
    : "";
  return `
    <div class="card" data-game-id="${g.id}">
      <div class="card-hero">${hero}</div>
      <div class="card-body">
        <div class="card-title">${escapeHtml(g.name)}</div>
        <div class="card-desc">${escapeHtml(g.description)}</div>
        <div class="card-actions">
          <button class="btn btn-primary" data-action="download">Baixar novamente</button>
        </div>
      </div>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadGames() {
  const { games } = await api("/api/games");
  cachedGames = games;
  renderStore();
}

function renderFeatured() {
  const featured = cachedGames.find((g) => g.name === "Pinguim Paradox") || cachedGames[0];
  if (!featured) return;

  const imgWrap = el("featuredImage");
  if (featured.hero_image_path) {
    imgWrap.innerHTML = `<img src="${featured.hero_image_path}" alt="${escapeHtml(featured.name)}" />
      <div class="hero-image-caption">Imagem do jogo</div>`;
  }

  el("btnDownloadFeatured").onclick = async () => {
    if (!currentUser || currentUser.isAdmin) return requireLogin("baixar jogos");
    window.location.href = `/api/download/${featured.id}`;
  };
  el("btnAddToLibraryFeatured").onclick = async () => {
    if (!currentUser || currentUser.isAdmin) return requireLogin("adicionar à biblioteca");
    try {
      await api(`/api/library/add/${featured.id}`, { method: "POST" });
      setToast("ok", "Adicionado à biblioteca.");
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  };
}

function renderStore() {
  renderFeatured();

  const grid = el("catalogGrid");
  const only = cachedGames.filter((g) => g.name === "Pinguim Paradox");
  grid.innerHTML = only.map((g) => gameCard(g)).join("");
  grid.querySelectorAll(".card").forEach((card) => {
    const id = Number(card.dataset.gameId);
    card.addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const action = btn.dataset.action;
      const g = cachedGames.find((x) => x.id === id);
      if (!g) return;
      if (action === "download") {
        if (!currentUser || currentUser.isAdmin) return requireLogin("baixar jogos");
        window.location.href = `/api/download/${g.id}`;
      }
      if (action === "add") {
        if (!currentUser || currentUser.isAdmin) return requireLogin("adicionar à biblioteca");
        try {
          await api(`/api/library/add/${g.id}`, { method: "POST" });
          setToast("ok", "Adicionado à biblioteca.");
        } catch (err) {
          setToast("err", `Erro: ${err.message}`);
        }
      }
    });
  });
}

async function loadLibrary() {
  if (!currentUser || currentUser.isAdmin) {
    el("libraryGrid").innerHTML = "";
    el("libraryEmpty").classList.remove("hidden");
    return;
  }
  const { games } = await api("/api/library");
  const grid = el("libraryGrid");
  grid.innerHTML = games.map(libraryCard).join("");
  el("libraryEmpty").classList.toggle("hidden", games.length !== 0);
  grid.querySelectorAll(".card").forEach((card) => {
    card.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const id = Number(card.dataset.gameId);
      window.location.href = `/api/download/${id}`;
    });
  });
}

async function loadProfile() {
  if (!currentUser || currentUser.isAdmin) {
    el("profileName").textContent = "Faça login para ver seu perfil.";
    el("profileGames").textContent = "0";
    el("profileFriends").textContent = "0";
    el("userResults").innerHTML = "";
    el("incomingRequests").innerHTML = "";
    el("outgoingRequests").innerHTML = "";
    el("friendsList").innerHTML = "";
    return;
  }

  const { user, stats } = await api("/api/profile");
  el("profileName").textContent = user.username;
  el("profileGames").textContent = String(stats.games);
  el("profileFriends").textContent = String(stats.friends);
  await loadFriends();
}

async function searchUsers() {
  if (!currentUser || currentUser.isAdmin) return requireLogin("procurar usuários");
  const q = el("userSearch").value.trim();
  const { users } = await api(`/api/users?q=${encodeURIComponent(q)}`);
  const wrap = el("userResults");
  if (!users.length) {
    wrap.innerHTML = `<div class="empty">Nenhum usuário encontrado.</div>`;
    return;
  }
  wrap.innerHTML = users
    .map(
      (u) => `
      <div class="item">
        <div class="item-main">
          <div class="item-title">${escapeHtml(u.username)}</div>
          <div class="item-sub">ID ${u.id}</div>
        </div>
        <div class="item-actions">
          <button class="btn btn-primary" data-action="request" data-id="${u.id}">Adicionar</button>
        </div>
      </div>
    `
    )
    .join("");
  wrap.querySelectorAll("button[data-action=request]").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = Number(b.dataset.id);
      try {
        const r = await api(`/api/friends/request/${id}`, { method: "POST" });
        setToast("ok", r.status === "accepted" ? "Amizade aceita automaticamente." : "Solicitação enviada.");
        await loadFriends();
      } catch (e) {
        setToast("err", `Erro: ${e.message}`);
      }
    });
  });
}

el("btnSearchUsers").addEventListener("click", () => searchUsers().catch((e) => setToast("err", `Erro: ${e.message}`)));

async function loadFriends() {
  if (!currentUser || currentUser.isAdmin) return;
  const { accepted, incoming, outgoing } = await api("/api/friends");

  const friends = accepted.map((r) => {
    const other =
      r.from_user_id === currentUser.id ? r.to_username : r.from_username;
    return other;
  });

  el("friendsList").innerHTML = friends.length
    ? friends.map((name) => `<div class="item"><div class="item-main"><div class="item-title">${escapeHtml(name)}</div><div class="item-sub">Amigo</div></div></div>`).join("")
    : `<div class="empty">Sem amizades ainda.</div>`;

  el("incomingRequests").innerHTML = incoming.length
    ? incoming
        .map(
          (r) => `
          <div class="item">
            <div class="item-main">
              <div class="item-title">${escapeHtml(r.from_username)}</div>
              <div class="item-sub">Solicitação pendente</div>
            </div>
            <div class="item-actions">
              <button class="btn btn-primary" data-action="accept" data-id="${r.id}">Aceitar</button>
              <button class="btn btn-danger" data-action="reject" data-id="${r.id}">Recusar</button>
            </div>
          </div>`
        )
        .join("")
    : `<div class="empty">Nenhuma solicitação recebida.</div>`;

  el("outgoingRequests").innerHTML = outgoing.length
    ? outgoing
        .map(
          (r) => `
          <div class="item">
            <div class="item-main">
              <div class="item-title">${escapeHtml(r.to_username)}</div>
              <div class="item-sub">Aguardando aceite</div>
            </div>
          </div>`
        )
        .join("")
    : `<div class="empty">Nenhuma solicitação enviada.</div>`;

  el("incomingRequests").querySelectorAll("button").forEach((b) => {
    b.addEventListener("click", async () => {
      const id = Number(b.dataset.id);
      const action = b.dataset.action;
      try {
        await api(`/api/friends/respond/${id}`, { method: "POST", body: { action } });
        setToast("ok", action === "accept" ? "Solicitação aceita." : "Solicitação recusada.");
        await loadProfile();
      } catch (e) {
        setToast("err", `Erro: ${e.message}`);
      }
    });
  });
}

async function loadAdmin() {
  const wrap = el("adminGames");
  if (!currentUser || !currentUser.isAdmin) {
    wrap.innerHTML = `<div class="empty">Faça login como admin para gerenciar jogos.</div>`;
    return;
  }

  await loadGames();
  wrap.innerHTML = cachedGames.map((g) => gameCard(g, { showAdmin: true })).join("");
  wrap.querySelectorAll(".card").forEach((card) => {
    const id = Number(card.dataset.gameId);
    card.addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const action = btn.dataset.action;
      const g = cachedGames.find((x) => x.id === id);
      if (!g) return;

      if (action === "delete") {
        if (!confirm(`Deletar "${g.name}"?`)) return;
        try {
          await api(`/api/admin/games/${g.id}`, { method: "DELETE" });
          setToast("ok", "Jogo deletado.");
          await loadAdmin();
          await hydrateAll();
        } catch (err) {
          setToast("err", `Erro: ${err.message}`);
        }
      }

      if (action === "edit") {
        openEditGameModal(g);
      }
    });
  });
}

function openEditGameModal(g) {
  const html = `
    <div class="field">
      <label>Nome</label>
      <input id="editName" value="${escapeHtml(g.name)}" />
    </div>
    <div class="field">
      <label>Descrição</label>
      <textarea id="editDesc">${escapeHtml(g.description)}</textarea>
    </div>
    <div class="row">
      <div class="field">
        <label>Imagem (hero)</label>
        <input id="editHero" type="file" accept="image/*" />
        <button class="btn" id="uploadHero">Enviar imagem</button>
      </div>
      <div class="field">
        <label>Build do jogo (zip/exe/etc)</label>
        <input id="editBuild" type="file" />
        <button class="btn" id="uploadBuild">Enviar build</button>
      </div>
    </div>
    <div class="row" style="margin-top:10px;">
      <button class="btn btn-primary" id="saveGame">Salvar</button>
      <button class="btn" id="closeEdit">Fechar</button>
    </div>
    <div class="hint" style="margin-top:10px;">
      Os arquivos são enviados pelo explorador de arquivos (input file).
    </div>
  `;
  showModal(`Editar: ${g.name}`, html);

  el("closeEdit").addEventListener("click", closeModal);

  el("saveGame").addEventListener("click", async () => {
    const name = el("editName").value.trim();
    const description = el("editDesc").value.trim();
    try {
      await api(`/api/admin/games/${g.id}`, { method: "PUT", body: { name, description } });
      setToast("ok", "Salvo.");
      closeModal();
      await loadAdmin();
      await hydrateAll();
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });

  el("uploadHero").addEventListener("click", async () => {
    const file = el("editHero").files?.[0];
    if (!file) return setToast("err", "Selecione uma imagem.");
    const fd = new FormData();
    fd.append("image", file);
    try {
      await api(`/api/admin/games/${g.id}/hero`, { method: "POST", body: fd, isForm: true });
      setToast("ok", "Imagem enviada.");
      await loadAdmin();
      await hydrateAll();
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });

  el("uploadBuild").addEventListener("click", async () => {
    const file = el("editBuild").files?.[0];
    if (!file) return setToast("err", "Selecione um arquivo de build.");
    const fd = new FormData();
    fd.append("build", file);
    try {
      await api(`/api/admin/games/${g.id}/build`, { method: "POST", body: fd, isForm: true });
      setToast("ok", "Build enviado.");
      await loadAdmin();
      await hydrateAll();
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });
}

el("adminCreateGame").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser || !currentUser.isAdmin) return requireLogin("criar jogos (admin)");
  const name = el("adminGameName").value.trim();
  const description = el("adminGameDesc").value.trim();
  try {
    await api("/api/admin/games", { method: "POST", body: { name, description } });
    el("adminGameName").value = "";
    el("adminGameDesc").value = "";
    setToast("ok", "Jogo criado.");
    await loadAdmin();
    await hydrateAll();
  } catch (err) {
    setToast("err", `Erro: ${err.message}`);
  }
});

el("feedbackForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = el("feedbackEmail").value.trim();
  const message = el("feedbackMessage").value.trim();
  try {
    await api("/api/feedback", { method: "POST", body: { email, message } });
    el("feedbackMessage").value = "";
    setToast("ok", "Feedback enviado. Obrigado!");
  } catch (err) {
    setToast("err", `Erro: ${err.message}`);
  }
});

async function hydrateAll() {
  try {
    await loadGames();
  } catch (e) {
    setToast("err", "Servidor não respondeu. Inicie o Node.js em /server.");
  }
}

function route() {
  const hash = location.hash || "#/store";
  const routeName = hash.replace("#/", "").split("?")[0];

  if (routeName === "library" && (!currentUser || currentUser.isAdmin)) {
    showView("viewLibrary");
    setActiveNav("library");
    el("libraryGrid").innerHTML = "";
    el("libraryEmpty").classList.remove("hidden");
    if (!currentUser) requireLogin("acessar a biblioteca");
    else setToast("err", "Admin não possui biblioteca.");
    return;
  }

  if (routeName === "profile" && (!currentUser || currentUser.isAdmin)) {
    showView("viewProfile");
    setActiveNav("profile");
    loadProfile().catch(() => {});
    if (!currentUser) requireLogin("acessar o perfil");
    else setToast("err", "Admin não possui perfil de usuário.");
    return;
  }

  if (routeName === "admin") {
    showView("viewAdmin");
    setActiveNav("admin");
    loadAdmin().catch((e) => setToast("err", `Erro: ${e.message}`));
    return;
  }

  if (routeName === "library") {
    showView("viewLibrary");
    setActiveNav("library");
    loadLibrary().catch((e) => setToast("err", `Erro: ${e.message}`));
    return;
  }

  if (routeName === "profile") {
    showView("viewProfile");
    setActiveNav("profile");
    loadProfile().catch((e) => setToast("err", `Erro: ${e.message}`));
    return;
  }

  showView("viewStore");
  setActiveNav("store");
  renderStore();
}

window.addEventListener("hashchange", route);

el("year").textContent = String(new Date().getFullYear());

(async function init() {
  await refreshMe();
  await hydrateAll();
  route();
})();

