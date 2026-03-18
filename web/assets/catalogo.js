import { api, el, escapeHtml, refreshMe, requireUser, setActiveNav, setToast, wireHeaderAuth } from "./core.js";

let currentUser = null;
let cachedGames = [];

function gameCard(g) {
  const hero = g.hero_image_path ? `<img src="${g.hero_image_path}" alt="${escapeHtml(g.name)}" />` : "";
  return `
    <div class="card" data-game-id="${g.id}">
      <div class="card-hero">${hero}</div>
      <div class="card-body">
        <div class="card-title">${escapeHtml(g.name)}</div>
        <div class="card-desc">${escapeHtml(g.description)}</div>
        <div class="card-actions">
          <button class="btn btn-primary" data-action="download">Baixar</button>
          <button class="btn" data-action="add">Adicionar à biblioteca</button>
        </div>
      </div>
    </div>
  `;
}

async function loadGames() {
  try {
    const { games } = await api("/api/games");
    // Agora mostra TODOS os jogos, não apenas "Pinguim Paradox"
    cachedGames = games;
    
    const grid = el("catalogGrid");
    if (!grid) return;
    
    if (cachedGames.length === 0) {
      grid.innerHTML = '<div class="empty">Nenhum jogo disponível no momento.</div>';
      return;
    }
    
    grid.innerHTML = cachedGames.map(gameCard).join("");

    // Adiciona eventos aos botões
    grid.querySelectorAll(".card").forEach((card) => {
      const id = Number(card.dataset.gameId);
      card.addEventListener("click", async (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const action = btn.dataset.action;
        const g = cachedGames.find((x) => x.id === id);
        if (!g) return;

        if (action === "download") {
          if (!requireUser(currentUser, { toastLabel: "baixar jogos" })) return;
          window.location.href = `/api/download/${g.id}`;
        }

        if (action === "add") {
          if (!requireUser(currentUser, { toastLabel: "adicionar à biblioteca" })) return;
          try {
            await api(`/api/library/add/${g.id}`, { method: "POST" });
            setToast("ok", "Jogo adicionado à biblioteca!");
          } catch (err) {
            setToast("err", `Erro: ${err.message}`);
          }
        }
      });
    });
    
    // Atualiza também o destaque na página inicial se existir
    updateFeaturedGame();
    
  } catch (error) {
    console.error("Erro ao carregar jogos:", error);
    setToast("err", "Erro ao carregar catálogo. Tente novamente.");
  }
}

// Função para atualizar o jogo em destaque na página inicial
function updateFeaturedGame() {
  // Só executa se estiver na página inicial
  const featuredImage = el("featuredImage");
  const btnDownloadFeatured = el("btnDownloadFeatured");
  const btnAddToLibraryFeatured = el("btnAddToLibraryFeatured");
  
  if (!featuredImage && !btnDownloadFeatured) return;
  
  // Pega o primeiro jogo como destaque, ou procura por "Pinguim Paradox"
  const featured = cachedGames.find((g) => g.name === "Pinguim Paradox") || cachedGames[0];
  if (!featured) return;

  // Atualiza a imagem
  if (featuredImage && featured.hero_image_path) {
    featuredImage.innerHTML = `<img src="${featured.hero_image_path}" alt="${escapeHtml(featured.name)}" />
      <div class="hero-image-caption">${escapeHtml(featured.name)}</div>`;
  } else if (featuredImage) {
    // Se não tiver imagem, mantém o placeholder mas atualiza o título
    const caption = featuredImage.querySelector(".hero-image-caption");
    if (caption) caption.textContent = featured.name;
  }

  // Atualiza os botões de destaque
  if (btnDownloadFeatured) {
    btnDownloadFeatured.onclick = async () => {
      if (!requireUser(currentUser, { toastLabel: "baixar jogos" })) return;
      window.location.href = `/api/download/${featured.id}`;
    };
  }
  
  if (btnAddToLibraryFeatured) {
    btnAddToLibraryFeatured.onclick = async () => {
      if (!requireUser(currentUser, { toastLabel: "adicionar à biblioteca" })) return;
      try {
        await api(`/api/library/add/${featured.id}`, { method: "POST" });
        setToast("ok", "Jogo adicionado à biblioteca!");
      } catch (e) {
        setToast("err", `Erro: ${e.message}`);
      }
    };
  }
}

// Escuta eventos de atualização de jogos (quando admin cria/edita/deleta)
window.addEventListener('gamesUpdated', () => {
  loadGames();
});

// Inicialização
(async function init() {
  const yearEl = el("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  
  setActiveNav("catalogo");
  currentUser = await refreshMe();
  wireHeaderAuth(currentUser);
  
  try {
    await loadGames();
  } catch (error) {
    setToast("err", "Servidor não respondeu. Inicie o Node.js em /server.");
  }
})();