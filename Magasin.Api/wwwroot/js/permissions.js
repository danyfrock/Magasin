/**
 * =============================================================================
 * RESTRICTIONS VISUELLES PAR RÔLE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Constantes & règles de permissions
 * 2. Application des restrictions visuelles
 * 3. Initialisation
 * =============================================================================
 */

// =============================================================================
// 1. Constantes & règles de permissions
// =============================================================================
const CLE_USER_ROLE = "userRole";
const DELAI_CHARGEMENT_ROLE_MS = 150;
const OPACITE_BOUTON_INTERDIT = "0.5";
const CURSEUR_BOUTON_INTERDIT = "not-allowed";
const MESSAGE_ACTION_INTERDITE = "Action non autorisée pour votre profil.";

const ReglesBoutonsInterdits = {
  Caissier: [
    "#produit-submit",
    "#stock-submit",
    "#utilisateur-submit"
  ],
  Magasinier: [
    "#utilisateur-submit",
    "#validerVente",
    "#btn-ouvrir-caisse",
    "#btn-valider-cloture"
  ]
};

// =============================================================================
// 2. Application des restrictions visuelles
// =============================================================================
function bloquerClicInterdit(event) {
  event.preventDefault();
  event.stopPropagation();
  alert(MESSAGE_ACTION_INTERDITE);
}

function appliquerRestrictionsVisuelles() {
  const userRole = sessionStorage.getItem(CLE_USER_ROLE);
  if (!userRole) return;

  const selecteursInterdits = ReglesBoutonsInterdits[userRole];
  if (!selecteursInterdits) return;

  selecteursInterdits.forEach(selecteur => {
    const elements = document.querySelectorAll(selecteur);

    elements.forEach(el => {
      el.disabled = true;
      el.style.opacity = OPACITE_BOUTON_INTERDIT;
      el.style.cursor = CURSEUR_BOUTON_INTERDIT;

      el.removeEventListener("click", bloquerClicInterdit, true);
      el.addEventListener("click", bloquerClicInterdit, true);
    });
  });
}

// =============================================================================
// 3. Initialisation
// =============================================================================
document.addEventListener("DOMContentLoaded", () => {
  setTimeout(appliquerRestrictionsVisuelles, DELAI_CHARGEMENT_ROLE_MS);
});
