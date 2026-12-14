/**
 * =============================================================================
 * COMPOSANT BILLETAGE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & état partagé
 * 3. Création & initialisation du composant
 * 4. Devises, totaux & grille Tabulator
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
const DEVISES_SECOURS = ["EUR", "XOF", "USD"];
const TEMPLATE_BILLETAGE_URL = "../components/billetage.html";
const HAUTEUR_GRILLE_BILLETAGE = "220px";

const vm = createGestionCaisseVM();

// =============================================================================
// 3. Création & initialisation du composant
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
    selectDevise:  host.querySelector("#billetage-devise"),
    inputValeur:   host.querySelector("#billetage-valeur-faciale"),
    inputQuantite: host.querySelector("#billetage-quantite"),
    btnAjouter:    host.querySelector("#btn-ajouter-billetage"),
    totalEl:       host.querySelector("#billetage-total"),
    grilleEl:      host.querySelector("#table-billetages"),
  };

  let lignes = [];

  // ===========================================================================
  // 4. Devises, totaux & grille Tabulator
  // ===========================================================================
  function formaterMontant(montant, devise) {
    if (typeof vm.formaterMontant === "function") {
      return vm.formaterMontant(montant, devise);
    }
    return formaterMontantDevise(montant, devise);
  }

  async function chargerDevises() {
    if (!dom.selectDevise) return;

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
      const opt = document.createElement("option");
      opt.value = code;
      opt.textContent = code;
      dom.selectDevise.append(opt);
    }

    const cible = devises.includes(deviseParDefaut) ? deviseParDefaut : devises[0];
    dom.selectDevise.value = cible;
  }

  if (dom.selectDevise && deviseParDefaut) {
    dom.selectDevise.value = deviseParDefaut;
  }

  const grille = new Tabulator(dom.grilleEl, {
    data: [],
    layout: "fitColumns",
    height: HAUTEUR_GRILLE_BILLETAGE,
    placeholder: "Aucune coupure saisie",
    columns: [
      { title: "Devise", field: "devise", width: 100 },
      {
        title: "Valeur faciale",
        field: "valeurFaciale",
        hozAlign: "right",
        formatter: cell => formaterMontant(cell.getValue(), cell.getRow().getData().devise)
      },
      { title: "Quantité", field: "quantite", hozAlign: "right", width: 120 },
      {
        title: "Sous-total",
        field: "sousTotal",
        hozAlign: "right",
        formatter: cell => formaterMontant(cell.getValue(), cell.getRow().getData().devise)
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
    return lignes.reduce((acc, l) => {
      acc[l.devise] = (acc[l.devise] ?? 0) + l.sousTotal;
      return acc;
    }, {});
  }

  function recalculerTotal() {
    if (!dom.totalEl) return;

    const parDevise = getTotalParDevise();
    const entrees = Object.entries(parDevise);

    if (entrees.length === 0) {
      dom.totalEl.textContent = formaterMontant(0, dom.selectDevise?.value || deviseParDefaut);
      return;
    }

    dom.totalEl.textContent = entrees
      .map(([devise, montant]) => formaterMontant(montant, devise))
      .join(" | ");
  }

  function rafraichirGrille() {
    const donnees = lignes.map((item, idx) => ({
      _index: idx,
      devise: item.devise,
      valeurFaciale: item.valeurFaciale,
      quantite: item.quantite,
      sousTotal: item.sousTotal
    }));
    grille.replaceData(donnees);
    recalculerTotal();
  }

  // ===========================================================================
  // 5. Saisie, suppression & API publique
  // ===========================================================================
  function ajouterCoupure() {
    const devise = String(dom.selectDevise?.value || deviseParDefaut).trim();
    const valeurFaciale = Number(dom.inputValeur?.value);
    const quantite = Number(dom.inputQuantite?.value);

    if (!devise || !Number.isFinite(valeurFaciale) || valeurFaciale <= 0) {
      dom.inputValeur?.focus();
      return;
    }

    if (!Number.isInteger(quantite) || quantite <= 0) {
      dom.inputQuantite?.focus();
      return;
    }

    const existante = lignes.find(
      l => l.devise === devise && Number(l.valeurFaciale) === valeurFaciale
    );

    if (existante) {
      existante.quantite += quantite;
      existante.sousTotal = existante.valeurFaciale * existante.quantite;
    } else {
      lignes.push({
        devise,
        valeurFaciale,
        quantite,
        sousTotal: valeurFaciale * quantite
      });
    }

    if (dom.inputValeur) dom.inputValeur.value = "";
    if (dom.inputQuantite) dom.inputQuantite.value = "";
    dom.inputValeur?.focus();

    rafraichirGrille();
  }

  function retirerLigne(index) {
    if (index < 0 || index >= lignes.length) return;
    lignes.splice(index, 1);
    rafraichirGrille();
  }

  function reinitialiser() {
    lignes = [];
    if (dom.inputValeur) dom.inputValeur.value = "";
    if (dom.inputQuantite) dom.inputQuantite.value = "";
    if (dom.selectDevise && deviseParDefaut) dom.selectDevise.value = deviseParDefaut;
    rafraichirGrille();
  }

  function getBilletages() {
    return lignes.map(
      l => new BilletageCreateModel({
        devise: l.devise,
        valeurFaciale: l.valeurFaciale,
        quantite: l.quantite
      })
    );
  }

  dom.btnAjouter?.addEventListener("click", ajouterCoupure);
  dom.inputQuantite?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      ajouterCoupure();
    }
  });

  await chargerDevises();
  rafraichirGrille();

  return {
    vm,
    getBilletages,
    reinitialiser,
    getTotalParDevise
  };
}
