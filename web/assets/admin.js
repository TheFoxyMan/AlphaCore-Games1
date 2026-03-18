import { api, el, escapeHtml, refreshMe, requireAdmin, setToast, wireHeaderAuth } from "./core.js";

let currentUser = null;
let cachedGames = [];

// Função para criar o card do jogo com botões de admin
function gameCard(g) {
  const hero = g.hero_image_path ? `<img src="${g.hero_image_path}" alt="${escapeHtml(g.name)}" />` : "";
  return `
    <div class="card" data-game-id="${g.id}">
      <div class="card-hero">${hero}</div>
      <div class="card-body">
        <div class="card-title">${escapeHtml(g.name)}</div>
        <div class="card-desc">${escapeHtml(g.description)}</div>
        <div class="card-actions">
          <button class="btn btn-primary" data-action="edit">Editar</button>
          <button class="btn btn-danger" data-action="delete">Deletar</button>
        </div>
      </div>
    </div>
  `;
}

// Abre modal para editar jogo
function openEditGameModal(g) {
  const modal = document.getElementById("modal");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  
  modalTitle.textContent = `Editar: ${g.name}`;
  modalBody.innerHTML = `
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
  
  modal.classList.remove("hidden");
  
  document.getElementById("closeEdit").addEventListener("click", () => {
    modal.classList.add("hidden");
  });
  
  document.getElementById("saveGame").addEventListener("click", async () => {
    const name = document.getElementById("editName").value.trim();
    const description = document.getElementById("editDesc").value.trim();
    await loadAdminGames();
    window.dispatchEvent(new CustomEvent('gamesUpdated'));
    try {
      await api(`/api/admin/games/${g.id}`, { method: "PUT", body: { name, description } });
      setToast("ok", "Jogo atualizado com sucesso.");
      modal.classList.add("hidden");
      await loadAdminGames();
      // Atualiza outras páginas também
      window.dispatchEvent(new CustomEvent('gamesUpdated'));
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });
  
  document.getElementById("uploadHero").addEventListener("click", async () => {
    const file = document.getElementById("editHero").files?.[0];
    if (!file) return setToast("err", "Selecione uma imagem.");
    const fd = new FormData();
    fd.append("image", file);
    try {
      await api(`/api/admin/games/${g.id}/hero`, { method: "POST", body: fd, isForm: true });
      setToast("ok", "Imagem enviada.");
      await loadAdminGames();
      window.dispatchEvent(new CustomEvent('gamesUpdated'));
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });
  
  document.getElementById("uploadBuild").addEventListener("click", async () => {
    const file = document.getElementById("editBuild").files?.[0];
    if (!file) return setToast("err", "Selecione um arquivo de build.");
    const fd = new FormData();
    fd.append("build", file);
    try {
      await api(`/api/admin/games/${g.id}/build`, { method: "POST", body: fd, isForm: true });
      setToast("ok", "Build enviado.");
      await loadAdminGames();
      window.dispatchEvent(new CustomEvent('gamesUpdated'));
    } catch (e) {
      setToast("err", `Erro: ${e.message}`);
    }
  });
}

// Carrega e mostra os jogos na página de admin
async function loadAdminGames() {
  if (!requireAdmin(currentUser)) {
    window.location.href = "/inicio.html";
    return;
  }
  
  const { games } = await api("/api/games");
  cachedGames = games;
  
  const wrap = document.getElementById("adminGames");
  if (!wrap) return;
  
  wrap.innerHTML = cachedGames.map(g => gameCard(g)).join("");
  
  wrap.querySelectorAll(".card").forEach((card) => {
    const id = Number(card.dataset.gameId);
    card.addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      const action = btn.dataset.action;
      const g = cachedGames.find(x => x.id === id);
      if (!g) return;
      
      if (action === "delete") {
        if (!confirm(`Tem certeza que deseja deletar "${g.name}"?`)) return;
        try {
          await api(`/api/admin/games/${g.id}`, { method: "DELETE" });
          setToast("ok", "Jogo deletado.");
          await loadAdminGames();
          window.dispatchEvent(new CustomEvent('gamesUpdated'));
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

// Configura o formulário de criar jogo
function setupCreateGameForm() {
  const form = document.getElementById("adminCreateGame");
  if (!form) return;
  
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!requireAdmin(currentUser)) return;
    
    const name = document.getElementById("adminGameName").value.trim();
    const description = document.getElementById("adminGameDesc").value.trim();
    
    try {
      await api("/api/admin/games", { method: "POST", body: { name, description } });
      document.getElementById("adminGameName").value = "";
      document.getElementById("adminGameDesc").value = "";
      setToast("ok", "Jogo criado com sucesso.");
      await loadAdminGames();
      window.dispatchEvent(new CustomEvent('gamesUpdated'));
    } catch (err) {
      setToast("err", `Erro: ${err.message}`);
    }
  });
}

// Inicialização
(async function init() {
  // Mostra o ano no footer
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  
  // Pega usuário atual
  currentUser = await refreshMe();
  wireHeaderAuth(currentUser);
  
  // Se não for admin, redireciona
  if (!requireAdmin(currentUser)) {
    window.location.href = "/inicio.html";
    return;
  }
  
  // Configura modal
  const modal = document.getElementById("modal");
  const modalClose = document.getElementById("modalClose");
  
  if (modalClose) {
    modalClose.addEventListener("click", () => {
      modal.classList.add("hidden");
    });
  }
  
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target.id === "modal") {
        modal.classList.add("hidden");
      }
    });
  }
  
  // Carrega jogos e configura formulário
  try {
    await loadAdminGames();
    setupCreateGameForm();
  } catch (e) {
    setToast("err", `Erro ao carregar: ${e.message}`);
  }
  // Depois de criar/editar/deletar um jogo, adicione:
window.dispatchEvent(new CustomEvent('gamesUpdated'));
})();