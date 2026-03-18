import { api, el, escapeHtml, refreshMe, requireUser, setActiveNav, setToast, wireHeaderAuth } from "./core.js";

let currentUser = null;

function libraryCard(g) {
  const hero = g.hero_image_path ? `<img src="${g.hero_image_path}" alt="${escapeHtml(g.name)}" />` : "";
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

async function loadLibrary() {
  const ok = requireUser(currentUser, { toastLabel: "acessar a biblioteca" });
  if (!ok) return;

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

(async function init() {
  el("year").textContent = String(new Date().getFullYear());
  setActiveNav("biblioteca");
  currentUser = await refreshMe();
  wireHeaderAuth(currentUser);
  try {
    await loadLibrary();
  } catch (e) {
    setToast("err", `Erro: ${e.message}`);
  }
})();

