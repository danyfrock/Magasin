
/**
 * =============================================================================
 * COMPOSANT BILLETAGE
 * =============================================================================
 *
 * 1. Imports
 * 2. Constantes & état partagé
 * 3. Création & initialisation
 * 4. Devises, coupures, totaux & grille
 * 5. Saisie, suppression & API publique
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createGestionCaisseVM } from "./viewModel/gestionCaisseVM.js";
import { BilletageCreateModel } from "./model/billetageCreateModel.js";
import { formaterMontantDevise } from "./formatage.js";
import { DEVISE_PAR_DEFAUT } from "./constants.js";

// =============================================================================
// 2. Constantes & état partagé
// =============================================================================
const ENDPOINT_DEVISES = "/api/caisse/currencies";
const ENDPOINT_COUPURES = "/data/coupures.json";
const DEVISES_SECOURS = ["EUR", "XOF", "$"];
const TEMPLATE_BILLETAGE_URL = "../components/billetage.html";
const HAUTEUR_GRILLE_BILLETAGE = "220px";

const vm = createGestionCaisseVM();

// =============================================================================
// 3. Création & initialisation
// =============================================================================

/**
 * Initialise un composant de saisie de billetage dans un conteneur DOM.
 * @param {HTMLElement|string} conteneur
 * @param {{ templateUrl?: string, deviseParDefaut?: string }} [options]
 */
export async function creerComposantBilletage(conteneur, options = {}) {
  const host = typeof conteneur === "string"
    ? document.querySelector(conteneur)
    : conteneur;

  if (!host) {
    throw new Error("Conteneur du composant billetage introuvable.");
  }

  const templateUrl = options.templateUrl ?? TEMPLATE_BILLETAGE_URL;
  const deviseParDefaut = options.deviseParDefaut ?? vm.deviseCaisse ?? DEVISE_PAR_DEFAUT;

  const response = await fetch(templateUrl);
  if (!response.ok) {
    throw new Error(`Impossible de charger le composant billetage (HTTP ${response.status}).`);
  }

  host.innerHTML = await response.text();

  const dom = {
    selectDevise: host.querySelector("#billetage-devise"),
    selectValeur: host.querySelector("#billetage-valeur-faciale"),
    inputQuantite: host.querySelector("#billetage-quantite"),
    btnAjouter: host.querySelector("#btn-ajouter-billetage"),
    image: host.querySelector("#billetage-image"),
    totalEl: host.querySelector("#billetage-total"),
    grilleEl: host.querySelector("#table-billetages")
  };

  let lignes = [];
  let coupuresParDevise = {};

  // ===========================================================================
  // 4. Devises, coupures, totaux & grille
  // ===========================================================================

  function formaterMontant(montant, devise) {
    if (typeof vm.formaterMontant === "function") {
      return vm.formaterMontant(montant, devise);
    }

    return formaterMontantDevise(montant, devise);
  }

  async function chargerDevises() {
    let devises = [];

    try {
      const response = await fetch(ENDPOINT_DEVISES);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();

      if (Array.isArray(data) && data.length > 0) {
        devises = data.map(d => String(d).trim()).filter(Boolean);
      }
    } catch {
      devises = DEVISES_SECOURS;
    }

    if (devises.length === 0) {
      devises = DEVISES_SECOURS;
    }

    dom.selectDevise.replaceChildren();

    for (const code of devises) {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = code;
      dom.selectDevise.append(option);
    }

    const cible = devises.includes(deviseParDefaut)
      ? deviseParDefaut
      : devises[0];

    dom.selectDevise.value = cible;
  }

  async function chargerCoupures() {
    const response = await fetch(ENDPOINT_COUPURES);

    if (!response.ok) {
      throw new Error(`Impossible de charger les coupures (HTTP ${response.status}).`);
    }

    coupuresParDevise = await response.json();
  }

  function afficherImage(coupure) {
    dom.image.hidden = true;
    dom.image.removeAttribute("src");

    if (!coupure?.image) return;

    dom.image.onload = () => {
      dom.image.hidden = false;
    };

    dom.image.onerror = () => {
      dom.image.hidden = true;
      dom.image.removeAttribute("src");
    };

    dom.image.src = coupure.image.startsWith("/")
      ? coupure.image
      : `/${coupure.image}`;
  }

  function actualiserCoupures() {
    const devise = dom.selectDevise.value;
    const coupures = coupuresParDevise[devise] ?? [];

    dom.selectValeur.replaceChildren();

    const optionInitiale = document.createElement("option");
    optionInitiale.value = "";
    optionInitiale.textContent = "Choisir une coupure";
    dom.selectValeur.append(optionInitiale);

    for (const coupure of coupures) {
      const option = document.createElement("option");

      option.value = String(coupure.valeur);
      option.dataset.type = coupure.type;
      option.dataset.image = coupure.image ?? "";

      const type = coupure.type === "piece" ? "Pièce" : "Billet";

      option.textContent = `${formaterMontant(coupure.valeur, devise)} (${type})`;

      dom.selectValeur.append(option);
    }

    dom.selectValeur.disabled = coupures.length === 0;
    afficherImage(null);
  }

  const grille = new Tabulator(dom.grilleEl, {
    data: [],
    layout: "fitColumns",
    height: HAUTEUR_GRILLE_BILLETAGE,
    placeholder: "Aucune coupure saisie",
    columns: [
      { title: "Devise", field: "devise", width: 100 },
      { title: "Type", field: "type", width: 100 },
      {
        title: "Valeur faciale",
        field: "valeurFaciale",
        hozAlign: "right",
        formatter: cell => formaterMontant(
          cell.getValue(),
          cell.getRow().getData().devise
        )
      },
      { title: "Quantité", field: "quantite", hozAlign: "right", width: 100 },
      {
        title: "Sous-total",
        field: "sousTotal",
        hozAlign: "right",
        formatter: cell => formaterMontant(
          cell.getValue(),
          cell.getRow().getData().devise
        )
      },
      {
        title: "Action",
        headerSort: false,
        width: 120,
        hozAlign: "center",
        formatter: () => '<button type="button" class="btn btn-annuler">Retirer</button>',
        cellClick: (_e, cell) => {
          const index = cell.getRow().getData()._index;
          retirerLigne(index);
        }
      }
    ]
  });

  function getTotalParDevise() {
    return lignes.reduce((acc, ligne) => {
      acc[ligne.devise] = (acc[ligne.devise] ?? 0) + ligne.sousTotal;
      return acc;
    }, {});
  }

  function recalculerTotal() {
    if (!dom.totalEl) return;

    const parDevise = getTotalParDevise();
    const entrees = Object.entries(parDevise);

    if (entrees.length === 0) {
      dom.totalEl.textContent = formaterMontant(
        0,
        dom.selectDevise?.value || deviseParDefaut
      );
      return;
    }

    dom.totalEl.textContent = entrees
      .map(([devise, montant]) => formaterMontant(montant, devise))
      .join(" | ");
  }

  function rafraichirGrille() {
    const donnees = lignes.map((ligne, index) => ({
      _index: index,
      devise: ligne.devise,
      type: ligne.type === "piece" ? "Pièce" : "Billet",
      valeurFaciale: ligne.valeurFaciale,
      quantite: ligne.quantite,
      sousTotal: ligne.sousTotal
    }));

    grille.replaceData(donnees);
    recalculerTotal();
  }

  // ===========================================================================
  // 5. Saisie, suppression & API publique
  // ===========================================================================

  function ajouterCoupure() {
    const devise = String(dom.selectDevise.value).trim();
    const option = dom.selectValeur.selectedOptions[0];

    const valeurFaciale = Number(dom.selectValeur.value);
    const type = option?.dataset.type;
    const quantite = Number(dom.inputQuantite.value);

    if (!devise || !Number.isFinite(valeurFaciale) || valeurFaciale <= 0 || !type) {
      dom.selectValeur.focus();
      return;
    }

    if (!Number.isInteger(quantite) || quantite <= 0) {
      dom.inputQuantite.focus();
      return;
    }

    const existante = lignes.find(
      ligne =>
        ligne.devise === devise &&
        ligne.valeurFaciale === valeurFaciale &&
        ligne.type === type
    );

    if (existante) {
      existante.quantite += quantite;
      existante.sousTotal = existante.valeurFaciale * existante.quantite;
    } else {
      lignes.push({
        devise,
        valeurFaciale,
        type,
        quantite,
        sousTotal: valeurFaciale * quantite
      });
    }

    dom.selectValeur.value = "";
    dom.inputQuantite.value = "";
    afficherImage(null);
    dom.inputQuantite.focus();

    rafraichirGrille();
  }

  function retirerLigne(index) {
    if (index < 0 || index >= lignes.length) return;

    lignes.splice(index, 1);
    rafraichirGrille();
  }

  function reinitialiser() {
    lignes = [];

    dom.selectValeur.value = "";
    dom.inputQuantite.value = "";

    if (dom.selectDevise && deviseParDefaut) {
      dom.selectDevise.value = deviseParDefaut;
    }

    actualiserCoupures();
    rafraichirGrille();
  }

  function getBilletages() {
    return lignes.map(
      ligne => new BilletageCreateModel({
        devise: ligne.devise,
        valeurFaciale: ligne.valeurFaciale,
        quantite: ligne.quantite
      })
    );
  }

  dom.selectDevise.addEventListener("change", actualiserCoupures);

  dom.selectValeur.addEventListener("change", () => {
    const option = dom.selectValeur.selectedOptions[0];

    afficherImage(option?.dataset.image
      ? { image: option.dataset.image }
      : null);
  });

  dom.btnAjouter?.addEventListener("click", ajouterCoupure);

  dom.inputQuantite?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      ajouterCoupure();
    }
  });

  await chargerDevises();
  await chargerCoupures();

  actualiserCoupures();
  rafraichirGrille();

  return {
    vm,
    getBilletages,
    reinitialiser,
    getTotalParDevise
  };
}
