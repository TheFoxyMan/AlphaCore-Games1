const API = "";

export async function api(path, { method = "GET", body, isForm = false } = {}) {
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

export const el = (id) => document.getElementById(id);

export function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function setToast(type, msg) {
  const t = el("toast");
  if (!t) return;
  t.classList.remove("hidden", "ok", "err");
  t.classList.add(type === "ok" ? "ok" : "err");
  t.textContent = msg;
  clearTimeout(setToast._to);
  setToast._to = setTimeout(() => t.classList.add("hidden"), 3200);
}

export function getNextParam() {
  const u = new URL(location.href);
  return u.searchParams.get("next") || "/inicio.html";
}

export function setActiveNav(current) {
  document.querySelectorAll(".nav a[data-route]").forEach((a) => {
    a.classList.toggle("active", a.dataset.route === current);
  });
}

export async function refreshMe() {
  try {
    const { user } = await api("/api/me");
    return user || null;
  } catch (e) {
    return null;
  }
}

export async function logout() {
  await api("/api/auth/logout", { method: "POST" });
}

export function redirectToLogin() {
  const next = `${location.pathname}${location.search}${location.hash}`;
  location.href = `/login.html?next=${encodeURIComponent(next)}`;
}

export function requireUser(currentUser, { toastLabel } = {}) {
  if (!currentUser) {
    if (toastLabel) setToast("err", `Você precisa estar logado para ${toastLabel}.`);
    redirectToLogin();
    return false;
  }
  if (currentUser.isAdmin) {
    if (toastLabel) setToast("err", "Admin não possui biblioteca/perfil.");
    return false;
  }
  return true;
}

export function requireAdmin(currentUser) {
  if (!currentUser) {
    setToast("err", "Faça login como admin.");
    redirectToLogin();
    return false;
  }
  if (!currentUser.isAdmin) {
    setToast("err", "Acesso restrito ao admin.");
    return false;
  }
  return true;
}

export function wireHeaderAuth(currentUser) {
  const pill = el("userPill");
  const btnLogin = el("btnLogin");
  const btnLogout = el("btnLogout");
  const adminLink = document.getElementById("adminLink");

  if (pill && btnLogin && btnLogout) {
    if (currentUser) {
      pill.textContent = currentUser.isAdmin ? "admin" : currentUser.username;
      pill.classList.remove("hidden");
      btnLogin.classList.add("hidden");
      btnLogout.classList.remove("hidden");
    } else {
      pill.classList.add("hidden");
      btnLogin.classList.remove("hidden");
      btnLogout.classList.add("hidden");
    }
  }

  if (adminLink) {
    if (currentUser?.isAdmin) {
      adminLink.classList.remove("hidden");
    } else {
      adminLink.classList.add("hidden");
    }
  }

  // Remove event listeners antigos para não duplicar
  if (btnLogin) {
    btnLogin.replaceWith(btnLogin.cloneNode(true));
    const newBtnLogin = el("btnLogin");
    if (newBtnLogin) {
      newBtnLogin.addEventListener("click", () => {
        location.href = "/login.html?next=" + encodeURIComponent(location.pathname);
      });
    }
  }

  if (btnLogout) {
    btnLogout.replaceWith(btnLogout.cloneNode(true));
    const newBtnLogout = el("btnLogout");
    if (newBtnLogout) {
      newBtnLogout.addEventListener("click", async () => {
        await logout();
        location.href = "/inicio.html";
      });
    }
  }
}