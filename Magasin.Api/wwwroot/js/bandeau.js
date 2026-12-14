/**
 * =============================================================================
 * BANDEAU & SESSION CAISSE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & sélecteurs DOM
 * 3. Thème & titre
 * 4. Session caisse & utilisateur
 * 5. Pot commun & navigation
 * 6. Chargement & exposition globale
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { CLE_SESSION_CAISSE, EVENEMENT_POT_COMMUN_REPRENDRE } from "./constants.js";

// =============================================================================
// 2. Constantes & sélecteurs DOM
// =============================================================================
const CLE_THEME = "theme";
const THEME_DEFAUT = "light";
const EVENEMENT_SESSION_CAISSE_CHANGE = "session-caisse:change";
const URL_BANDEAU_HTML = "/components/bandeau.html";
const URL_POT_COMMUN_HTML = "/components/pot-commun.html";
const URL_POT_COMMUN_CSS = "/css/pot-commun.css";
const URL_POT_COMMUN_JS = "/js/potCommun.js";
const URL_LOGIN_PAGE = "/pages/login.html";
const DELAI_POT_COMMUN_MS = 3000;

const dom = {
  conteneurBandeau: document.getElementById("bandeau"),
  pageTitle:        null,
  caisseSession:    null,
  selectTheme:      null,
  connectedUser:    null,
  btnPotCommun:     null,
  drawerPotCommun:  null,
};

function lierElementsBandeau() {
  dom.pageTitle       = document.getElementById("pageTitle");
  dom.caisseSession   = document.getElementById("caisseSession");
  dom.selectTheme     = document.getElementById("themeSelector");
  dom.connectedUser   = document.getElementById("connectedUser");
  dom.btnPotCommun    = document.getElementById("pot-commun-toggle");
  dom.drawerPotCommun = document.getElementById("pot-commun-drawer");
}

// Appliquer le thème le plus tôt possible (évite le flash)
(function () {
  const theme = localStorage.getItem(CLE_THEME) || THEME_DEFAUT;
  document.documentElement.setAttribute("data-theme", theme);
})();

// =============================================================================
// 3. Thème & titre
// =============================================================================
function setTitle(titre) {
  document.title = `${titre} - Magasin`;

  if (dom.pageTitle) {
    dom.pageTitle.textContent = titre;
  }
}

function changerTheme(nomTheme) {
  document.documentElement.setAttribute("data-theme", nomTheme);
  localStorage.setItem(CLE_THEME, nomTheme);
}

// =============================================================================
// 4. Session caisse & utilisateur
// =============================================================================
function afficherCaisseSession(session = undefined) {
  const valeurSession = session === undefined
    ? (() => {
        try {
          return JSON.parse(sessionStorage.getItem(CLE_SESSION_CAISSE));
        } catch {
          return null;
        }
      })()
    : session;

  if (!dom.caisseSession) return;

  dom.caisseSession.textContent = valeurSession?.nomCaisse
    ? `Caisse : ${valeurSession.nomCaisse}`
    : "Aucune caisse sélectionnée";
}

async function chargerUtilisateurConnecte() {
  try {
    const responseUtilisateur = await fetch("/api/auth/me");
    if (!responseUtilisateur.ok) return;

    const utilisateur = await responseUtilisateur.json();

    if (dom.connectedUser) {
      dom.connectedUser.textContent = `${utilisateur.username} (${utilisateur.role})`;
    }

    sessionStorage.setItem("userRole", utilisateur.role);

    const userId = utilisateur.id ?? utilisateur.utilisateurId ?? null;
    if (userId != null) {
      sessionStorage.setItem("userId", String(userId));
    }
  } catch (error) {
    console.error("Erreur lors du chargement de l'utilisateur connecté :", error);
  }
}

// =============================================================================
// 5. Pot commun & navigation
// =============================================================================
function attendrePotCommunConstructeur(timeoutMs = DELAI_POT_COMMUN_MS) {
  return new Promise((resolve, reject) => {
    if (typeof window.PotCommun === "function") {
      resolve(window.PotCommun);
      return;
    }

    const debut = performance.now();
    function verifier() {
      if (typeof window.PotCommun === "function") {
        resolve(window.PotCommun);
        return;
      }
      if (performance.now() - debut >= timeoutMs) {
        reject(new Error("window.PotCommun n'est pas disponible après chargement de potCommun.js."));
        return;
      }
      requestAnimationFrame(verifier);
    }
    requestAnimationFrame(verifier);
  });
}

async function chargerPotCommun() {
  if (!dom.btnPotCommun) return;

  if (!document.querySelector(`link[href="${URL_POT_COMMUN_CSS}"]`)) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = URL_POT_COMMUN_CSS;
    document.head.appendChild(css);
  }

  dom.drawerPotCommun = document.getElementById("pot-commun-drawer");
  if (!dom.drawerPotCommun) {
    const response = await fetch(URL_POT_COMMUN_HTML);
    if (!response.ok) {
      throw new Error("Impossible de charger le Pot commun.");
    }
    document.body.insertAdjacentHTML("beforeend", await response.text());
    dom.drawerPotCommun = document.getElementById("pot-commun-drawer");
  }

  if (typeof window.PotCommun !== "function") {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.type = "module";
      script.src = URL_POT_COMMUN_JS;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Impossible de charger potCommun.js."));
      document.body.appendChild(script);
    });
  }

  const PotCommunCtor = await attendrePotCommunConstructeur();

  window.potCommun = new PotCommunCtor({
    getCurrentUserId: () => sessionStorage.getItem("userId"),
    onReprendre: detail => {
      document.dispatchEvent(new CustomEvent(EVENEMENT_POT_COMMUN_REPRENDRE, { detail }));
    }
  });
}

function gererLienRetour(conteneur) {
  const backLink = conteneur.querySelector(".back-link");
  if (!backLink) return;

  const cheminActuel = window.location.pathname;
  if (cheminActuel.endsWith("index.html") || cheminActuel === "/") {
    backLink.style.display = "none";
  }
}

async function logout() {
  const response = await fetch("/api/auth/logout", {
    method: "POST"
  });
  if (response.ok) {
    window.location.href = URL_LOGIN_PAGE;
  }
}

// =============================================================================
// 6. Chargement & exposition globale
// =============================================================================
async function chargerBandeau() {
  dom.conteneurBandeau = dom.conteneurBandeau ?? document.getElementById("bandeau");
  if (!dom.conteneurBandeau) return;

  const response = await fetch(URL_BANDEAU_HTML);
  if (!response.ok) {
    throw new Error("Impossible de charger le bandeau.");
  }

  dom.conteneurBandeau.innerHTML = await response.text();
  lierElementsBandeau();

  afficherCaisseSession();

  document.addEventListener(EVENEMENT_SESSION_CAISSE_CHANGE, event => {
    afficherCaisseSession(event.detail);
  });

  const titre = dom.conteneurBandeau.dataset.title || "Magasin";
  setTitle(titre);

  const themeSauvegarde = localStorage.getItem(CLE_THEME) || THEME_DEFAUT;
  if (dom.selectTheme) {
    dom.selectTheme.value = themeSauvegarde;
  }

  gererLienRetour(dom.conteneurBandeau);

  await chargerUtilisateurConnecte();
  await chargerPotCommun();
}

document.addEventListener("DOMContentLoaded", () => {
  void chargerBandeau();
});

Object.assign(window, {
  changerTheme,
  logout
});
