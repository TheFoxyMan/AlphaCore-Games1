import { api, el, escapeHtml, refreshMe, setActiveNav, setToast, wireHeaderAuth, requireUser } from "./core.js";

let currentUser = null;
let cachedGames = [];

async function loadGames() {
  try {
    const { games } = await api("/api/games");
    cachedGames = games;
    updateFeaturedGame();
  } catch (error) {
    console.error("Erro ao carregar jogos:", error);
  }
}

function updateFeaturedGame() {
  // Pega o primeiro jogo como destaque, ou procura por "Pinguim Paradox"
  const featured = cachedGames.find((g) => g.name === "Pinguim Paradox") || cachedGames[0];
  if (!featured) return;

  // Atualiza o título
  const heroTitle = document.querySelector(".hero-title");
  if (heroTitle) heroTitle.textContent = featured.name;
  
  // Atualiza a descrição
  const heroDesc = document.querySelector(".hero-desc");
  if (heroDesc) heroDesc.textContent = featured.description;

  // Atualiza a imagem
  const imgWrap = el("featuredImage");
  if (imgWrap) {
    if (featured.hero_image_path) {
      imgWrap.innerHTML = `<img src="${featured.hero_image_path}" alt="${escapeHtml(featured.name)}" />
        <div class="hero-image-caption">${escapeHtml(featured.name)}</div>`;
    } else {
      // Mantém o placeholder mas atualiza a legenda
      const caption = imgWrap.querySelector(".hero-image-caption");
      if (caption) caption.textContent = featured.name;
    }
  }

  // Atualiza os botões
  const btnDownload = el("btnDownloadFeatured");
  if (btnDownload) {
    btnDownload.onclick = async () => {
      if (!requireUser(currentUser, { toastLabel: "baixar jogos" })) return;
      window.location.href = `/api/download/${featured.id}`;
    };
  }
  
  const btnAdd = el("btnAddToLibraryFeatured");
  if (btnAdd) {
    btnAdd.onclick = async () => {
      if (!requireUser(currentUser, { toastLabel: "adicionar à biblioteca" })) return;
      try {
        await api(`/api/library/add/${featured.id}`, { method: "POST" });
        setToast("ok", "Adicionado à biblioteca.");
      } catch (e) {
        setToast("err", `Erro: ${e.message}`);
      }
    };
  }
}

function wireFeedback() {
  const form = el("feedbackForm");
  if (!form) return;
  
  // Remove listeners antigos
  const newForm = form.cloneNode(true);
  form.parentNode.replaceChild(newForm, form);
  
  newForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = el("feedbackEmail")?.value.trim() || "";
    const message = el("feedbackMessage")?.value.trim();
    if (!message) return setToast("err", "Digite uma mensagem");
    
    try {
      await api("/api/feedback", { method: "POST", body: { email, message } });
      if (el("feedbackMessage")) el("feedbackMessage").value = "";
      setToast("ok", "Feedback enviado. Obrigado!");
    } catch (err) {
      setToast("err", `Erro: ${err.message}`);
    }
  });
}

// Escuta eventos de atualização
window.addEventListener('gamesUpdated', () => {
  loadGames();
});

(async function init() {
  const yearEl = el("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  
  setActiveNav("inicio");
  currentUser = await refreshMe();
  wireHeaderAuth(currentUser);
  wireFeedback();
  
  try {
    await loadGames();
  } catch (error) {
    setToast("err", "Servidor não respondeu. Inicie o Node.js em /server.");
  }
})();