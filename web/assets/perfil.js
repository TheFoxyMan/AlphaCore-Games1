import { api, el, escapeHtml, refreshMe, requireUser, setActiveNav, setToast, wireHeaderAuth } from "./core.js";

let currentUser = null;

async function loadProfile() {
  const ok = requireUser(currentUser, { toastLabel: "acessar o perfil" });
  if (!ok) return;

  const { user, stats } = await api("/api/profile");
  el("profileName").textContent = user.username;
  el("profileGames").textContent = String(stats.games);
  el("profileFriends").textContent = String(stats.friends);

  await loadFriends();
}

async function searchUsers() {
  const ok = requireUser(currentUser, { toastLabel: "procurar usuários" });
  if (!ok) return;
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

async function loadFriends() {
  const ok = requireUser(currentUser);
  if (!ok) return;

  const { accepted, incoming, outgoing } = await api("/api/friends");

  const friends = accepted.map((r) => (r.from_user_id === currentUser.id ? r.to_username : r.from_username));

  el("friendsList").innerHTML = friends.length
    ? friends
        .map(
          (name) =>
            `<div class="item"><div class="item-main"><div class="item-title">${escapeHtml(name)}</div><div class="item-sub">Amigo</div></div></div>`
        )
        .join("")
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

el("btnSearchUsers").addEventListener("click", () => {
  searchUsers().catch((e) => setToast("err", `Erro: ${e.message}`));
});

(async function init() {
  el("year").textContent = String(new Date().getFullYear());
  setActiveNav("perfil");
  currentUser = await refreshMe();
  wireHeaderAuth(currentUser);
  try {
    await loadProfile();
  } catch (e) {
    setToast("err", `Erro: ${e.message}`);
  }
})();

