
import { CLE_SESSION_CAISSE } from "./constants.js";
import { EVENEMENT_POT_COMMUN_REPRENDRE } from "./constants.js";

// Appliquer le thème le plus tôt possible (évite le flash)
(function () {
    const theme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
})();

function setTitle(titre) {
    document.title = `${titre} - Magasin`;

    const pageTitle = document.getElementById("pageTitle");
    if (pageTitle) {
        pageTitle.textContent = titre;
    }
}

function changerTheme(nomTheme) {
    document.documentElement.setAttribute('data-theme', nomTheme);
    localStorage.setItem('theme', nomTheme);
}

function attendrePotCommunConstructeur(timeoutMs = 3000) {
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

    const element = document.getElementById("caisseSession");
    if (!element) return;

    element.textContent = valeurSession?.nomCaisse
        ? `Caisse : ${valeurSession.nomCaisse}`
        : "Aucune caisse sélectionnée";
}

async function chargerBandeau() {
    const conteneur = document.getElementById("bandeau");
    if (!conteneur) return;

    const response = await fetch("/components/bandeau.html");
    if (!response.ok) {
        throw new Error("Impossible de charger le bandeau.");
    }

    conteneur.innerHTML = await response.text();
    afficherCaisseSession();

    document.addEventListener("session-caisse:change", event => {
        afficherCaisseSession(event.detail);
    });

    const titre = conteneur.dataset.title || "Magasin";
    setTitle(titre);

    const themeSauvegarde = localStorage.getItem('theme') || 'light';
    const selectTheme = document.getElementById("themeSelector");
    if (selectTheme) {
        selectTheme.value = themeSauvegarde;
    }

    gererLienRetour(conteneur);

    try {
        const responseUtilisateur = await fetch("/api/auth/me");
        if (responseUtilisateur.ok) {
            const utilisateur = await responseUtilisateur.json();

            const connectedUserEl = document.getElementById("connectedUser");
            if (connectedUserEl) {
                connectedUserEl.textContent = `${utilisateur.username} (${utilisateur.role})`;
            }

            sessionStorage.setItem("userRole", utilisateur.role);

            const userId = utilisateur.id ?? utilisateur.utilisateurId ?? null;
            if (userId != null) {
                sessionStorage.setItem("userId", String(userId));
            }
        }
    } catch (error) {
        console.error("Erreur lors du chargement de l'utilisateur connecté :", error);
    }

    await chargerPotCommun();
}

async function chargerPotCommun() {
    const bouton = document.getElementById("pot-commun-toggle");
    if (!bouton) return;

    if (!document.querySelector('link[href="/css/pot-commun.css"]')) {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "/css/pot-commun.css";
        document.head.appendChild(css);
    }

    if (!document.getElementById("pot-commun-drawer")) {
        const response = await fetch("/components/pot-commun.html");
        if (!response.ok) {
            throw new Error("Impossible de charger le Pot commun.");
        }
        document.body.insertAdjacentHTML("beforeend", await response.text());
    }

    if (typeof window.PotCommun !== "function") {
        await new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.type = "module";
            script.src = "/js/potCommun.js";
            script.onload = resolve;
            script.onerror = () => reject(new Error("Impossible de charger potCommun.js."));
            document.body.appendChild(script);
        });
    }

    const PotCommunCtor = await attendrePotCommunConstructeur();

    window.potCommun = new PotCommunCtor({
        getCurrentUserId: () => sessionStorage.getItem("userId"),
        onReprendre: (detail) => {
            document.dispatchEvent(new CustomEvent(EVENEMENT_POT_COMMUN_REPRENDRE, { detail }));
        }
    });
}

async function logout() {
    const response = await fetch("/api/auth/logout", {
        method: "POST"
    });
    if (response.ok) {
        window.location.href = "/pages/login.html";
    }
}

function gererLienRetour(conteneur) {
    const backLink = conteneur.querySelector(".back-link");
    if (!backLink) return;

    const cheminActuel = window.location.pathname;
    if (cheminActuel.endsWith("index.html") || cheminActuel === "/") {
        backLink.style.display = "none";
    }
}

document.addEventListener("DOMContentLoaded", () => {
    void chargerBandeau();
});

Object.assign(window, {
    changerTheme,
    logout
});