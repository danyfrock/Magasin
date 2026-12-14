/**
 * =============================================================================
 * AUTHENTIFICATION & LOGIN
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Constantes & sélecteurs DOM
 * 2. État interne & interception fetch
 * 3. Boutons mot de passe & vérification session
 * 4. Page de connexion & changement mot de passe
 * 5. Initialisation
 * =============================================================================
 */

// =============================================================================
// 1. Constantes & sélecteurs DOM
// =============================================================================
const URL_LOGIN_PAGE = "../pages/login.html";
const URL_ACCUEIL = "../index.html";
const ENDPOINT_AUTH_ME = "/api/auth/me";
const ENDPOINT_AUTH_LOGIN = "/api/auth/login";
const ENDPOINT_AUTH_CHANGE_PASSWORD = "/api/auth/change-password";
const CLE_THEME = "theme";
const THEME_DEFAUT = "light";

const dom = {
  togglesPassword: document.querySelectorAll(".toggle-password"),
  loginForm:       document.getElementById("login-form"),
  loginUsername:   document.getElementById("login-username"),
  loginPassword:   document.getElementById("login-password"),
  loginError:      document.getElementById("login-error"),
  loginCard:       document.getElementById("login-card"),
  passwordForm:    document.getElementById("password-form"),
  oldPassword:     document.getElementById("old-password"),
  newPassword:     document.getElementById("new-password"),
  confirmPassword: document.getElementById("confirm-password"),
  passwordError:   document.getElementById("password-error"),
  passwordCard:    document.getElementById("password-card"),
};

// =============================================================================
// 2. État interne & interception fetch
// =============================================================================
const isLoginPage = window.location.pathname.includes("login.html");
const originalFetch = window.fetch.bind(window);

window.fetch = async function (...args) {
  const response = await originalFetch(...args);

  if (response.status === 401 && !isLoginPage) {
    window.location.href = URL_LOGIN_PAGE;
    throw new Error("Session expirée ou non authentifié.");
  }

  return response;
};

// =============================================================================
// 3. Boutons mot de passe & vérification session
// =============================================================================
function initialiserBoutonsMotDePasse() {
  dom.togglesPassword.forEach(button => {
    button.addEventListener("click", () => {
      const input = button.parentElement?.querySelector("input");
      if (!input) return;

      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      button.setAttribute(
        "aria-label",
        visible ? "Masquer le mot de passe" : "Afficher le mot de passe"
      );
    });
  });
}

function verifierSessionAuthentifiee() {
  originalFetch(ENDPOINT_AUTH_ME)
    .then(res => {
      if (!res.ok) {
        window.location.href = URL_LOGIN_PAGE;
      }
    })
    .catch(() => {
      window.location.href = URL_LOGIN_PAGE;
    });
}

// =============================================================================
// 4. Page de connexion & changement mot de passe
// =============================================================================
function initialiserFormulaireConnexion() {
  if (!dom.loginForm) return;

  dom.loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const username = dom.loginUsername?.value ?? "";
    const password = dom.loginPassword?.value ?? "";
    if (dom.loginError) dom.loginError.textContent = "";

    try {
      const response = await originalFetch(ENDPOINT_AUTH_LOGIN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.doitChangerMotDePasse) {
          if (dom.loginCard) dom.loginCard.style.display = "none";
          if (dom.passwordCard) dom.passwordCard.style.display = "block";
        } else {
          window.location.href = URL_ACCUEIL;
        }
      } else {
        const err = await response.json();
        if (dom.loginError) {
          dom.loginError.textContent = err.message || "Identifiants incorrects.";
        }
      }
    } catch {
      if (dom.loginError) {
        dom.loginError.textContent = "Erreur de connexion au serveur.";
      }
    }
  });
}

function initialiserFormulaireChangementMotDePasse() {
  if (!dom.passwordForm) return;

  dom.passwordForm.addEventListener("submit", async event => {
    event.preventDefault();

    const oldPassword = dom.oldPassword?.value ?? "";
    const newPassword = dom.newPassword?.value ?? "";
    const confirmPasswordInput = dom.confirmPassword?.value ?? "";
    if (dom.passwordError) dom.passwordError.textContent = "";

    if (newPassword !== confirmPasswordInput) {
      if (dom.passwordError) {
        dom.passwordError.textContent = "Les nouveaux mots de passe ne correspondent pas.";
      }
      return;
    }

    try {
      const response = await originalFetch(ENDPOINT_AUTH_CHANGE_PASSWORD, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPassword, newPassword })
      });

      if (response.ok) {
        alert("Mot de passe mis à jour avec succès ! Veuillez vous reconnecter.");
        window.location.href = URL_LOGIN_PAGE;
      } else {
        const err = await response.json();
        if (dom.passwordError) {
          dom.passwordError.textContent = err.message || "Erreur lors du changement.";
        }
      }
    } catch {
      if (dom.passwordError) {
        dom.passwordError.textContent = "Erreur technique.";
      }
    }
  });
}

function initialiserPageLogin() {
  const theme = localStorage.getItem(CLE_THEME) || THEME_DEFAUT;
  document.documentElement.setAttribute("data-theme", theme);

  initialiserFormulaireConnexion();
  initialiserFormulaireChangementMotDePasse();
}

// =============================================================================
// 5. Initialisation
// =============================================================================
document.addEventListener("DOMContentLoaded", () => {
  initialiserBoutonsMotDePasse();

  if (isLoginPage) {
    initialiserPageLogin();
    return;
  }

  verifierSessionAuthentifiee();
});
