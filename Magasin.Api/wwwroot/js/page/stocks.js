/**
 * =============================================================================
 * STOCKS PAGE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & sélecteurs DOM
 * 3. État interne
 * 4. Initialisation & grille Tabulator
 * 5. Formulaire & validation stock
 * 6. Chargement & mise à jour des données
 * 7. Pot commun & événements globaux
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createStocksVM } from "../viewModel/stocksVM.js";
import { imprimerPlancheEtiquettes } from "../impressionEtiquettes.js";
import { HTTP_STATUTS } from "../httpClient.js";
import { EVENEMENT_POT_COMMUN_REPRENDRE } from "../constants.js";

// =============================================================================
// 2. Constantes & sélecteurs DOM
// =============================================================================
const PAGINATION_TAILLE_DEFAUT = 15;
const PAGINATION_TAILLES_DISPONIBLES = [10, 15, 25, 50];
const DUREE_MESSAGE_SUCCES_MS = 2500;
const TITRE_PLAN_ETIQUETTES = "Étiquettes produits";

const dom = {
  tableStock: document.getElementById("stock-table"),
  btnImprimer: document.getElementById("btn-imprimer"),
  inputCodeBarre: document.getElementById("code-barre"),
  inputQuantite: document.getElementById("quantite"),
  formStock: document.getElementById("stock-form"),
  btnAnnuler: document.getElementById("btn-annuler"),
  btnValider: document.getElementById("btn-valider"),
  messageValidation: document.getElementById("message-validation"),
  messageSucces: document.getElementById("message-succes")
};

// =============================================================================
// 3. État interne
// =============================================================================
const vm = createStocksVM();
let stockTable = null;

// =============================================================================
// 4. Initialisation & grille Tabulator
// =============================================================================
document.addEventListener("DOMContentLoaded", () => {
  void initialiserPageStocks();
});

async function initialiserPageStocks() {
  initialiserGrille();
  initialiserFormulaire();
  await chargerStocksSurPage();
}

function initialiserGrille() {
  if (!dom.tableStock) return;

  stockTable = new Tabulator(dom.tableStock, {
    layout: "fitColumns",
    pagination: true,
    paginationSize: PAGINATION_TAILLE_DEFAUT,
    paginationSizeSelector: PAGINATION_TAILLES_DISPONIBLES,
    placeholder: "Aucun stock",
    columns: [
      {
        title: "Produit",
        field: "produitNom",
        headerFilter: "input",
        sorter: "string"
      },
      {
        title: "Code-barres",
        field: "codeBarre",
        headerFilter: "input",
        sorter: "string"
      },
      {
        title: "Code-barres scannable",
        field: "scannableCodebarre",
        formatter: cell => {
          const base64 = cell.getValue();
          if (!base64) return "";
          return `<img src="data:image/png;base64,${base64}" alt="Code-barres" style="height: 50px; max-width: 180px;">`;
        },
        hozAlign: "center",
        headerSort: false,
        width: 200
      },
      {
        title: "Quantité",
        field: "quantite",
        headerFilter: "input",
        sorter: "number",
        hozAlign: "right"
      }
    ]
  });

  stockTable.on("rowDblClick", (_event, row) => {
    void selectionnerLignePourAjustement(row.getData());
  });

  dom.btnImprimer?.addEventListener("click", imprimerEtiquettesSurPage);
}

async function selectionnerLignePourAjustement(ligne) {
  const codeBarre = ligne?.codeBarre ? String(ligne.codeBarre).trim() : "";
  if (!codeBarre || !dom.inputCodeBarre) return;

  dom.inputCodeBarre.value = codeBarre;
  dom.inputCodeBarre.focus();
  await verifierFormulaire();
}

function imprimerEtiquettesSurPage() {
  if (!stockTable) return;

  const donneesFiltrees = stockTable.getData("active");
  const etiquettes = vm.construireEtiquettes(donneesFiltrees).map(etiquette => ({
    titre: etiquette.nom ?? "",
    codeBarre: etiquette.codeBarre,
    scannableCodebarre: etiquette.scannableCodebarre
  }));

  if (etiquettes.length === 0) {
    alert("Aucune étiquette à imprimer pour ce filtre (quantités à 0 ou aucun résultat).");
    return;
  }

  imprimerPlancheEtiquettes(etiquettes, { titrePage: TITRE_PLAN_ETIQUETTES });
}

// =============================================================================
// 5. Formulaire & validation stock
// =============================================================================
function initialiserFormulaire() {
  dom.inputCodeBarre?.addEventListener("input", () => {
    void verifierFormulaire();
  });

  dom.inputQuantite?.addEventListener("input", () => {
    void verifierFormulaire();
  });

  dom.formStock?.addEventListener("submit", event => {
    void mettreAJourStockSurPage(event);
  });

  dom.btnAnnuler?.addEventListener("click", nettoyerFormulaire);
}

async function verifierFormulaire() {
  const codeBarre = dom.inputCodeBarre?.value.trim() ?? "";
  const quantite = dom.inputQuantite?.value ?? "";

  if (dom.btnValider) dom.btnValider.disabled = true;
  if (dom.messageValidation) dom.messageValidation.textContent = "";

  if (codeBarre === "") {
    if (dom.messageValidation) dom.messageValidation.textContent = "Saisir un code-barres.";
    return;
  }

  if (quantite === "") {
    if (dom.messageValidation) dom.messageValidation.textContent = "Saisir une quantité.";
    return;
  }

  if (!Number.isInteger(Number(quantite))) {
    if (dom.messageValidation) dom.messageValidation.textContent = "La quantité doit être un nombre entier.";
    return;
  }

  try {
    await vm.verifierCodeBarre(codeBarre);
    if (dom.btnValider) dom.btnValider.disabled = false;
    if (dom.messageValidation) dom.messageValidation.textContent = "";
  } catch {
    if (dom.btnValider) dom.btnValider.disabled = true;
    if (dom.messageValidation) dom.messageValidation.textContent = "Code-barres introuvable.";
  }
}

function nettoyerFormulaire() {
  dom.formStock?.reset();
  if (dom.btnValider) dom.btnValider.disabled = true;
  if (dom.messageValidation) dom.messageValidation.textContent = "";
}

function afficherSucces() {
  if (!dom.messageSucces) return;
  dom.messageSucces.textContent = "✓ Stock mis à jour";
  dom.messageSucces.classList.add("visible");

  setTimeout(() => {
    dom.messageSucces?.classList.remove("visible");
  }, DUREE_MESSAGE_SUCCES_MS);
}

function afficherErreur(messageTexte) {
  alert(messageTexte);
}

// =============================================================================
// 6. Chargement & mise à jour des données
// =============================================================================
async function chargerStocksSurPage() {
  try {
    const stocks = await vm.chargerStocks();
    stockTable?.setData(vm.versLignesGrille(stocks));
  } catch {
    afficherErreur("Impossible de charger les stocks.");
  }
}

async function mettreAJourStockSurPage(event) {
  event.preventDefault();

  const codeBarre = dom.inputCodeBarre?.value.trim() ?? "";
  const quantite = Number(dom.inputQuantite?.value);

  if (codeBarre === "" || !Number.isInteger(quantite)) return;

  if (dom.btnValider) dom.btnValider.disabled = true;

  try {
    await vm.mettreAJourStock(codeBarre, quantite);
    afficherSucces();
    nettoyerFormulaire();
    await chargerStocksSurPage();
  } catch (error) {
    if (error?.response && error.response.status === HTTP_STATUTS.NOT_FOUND) {
      afficherErreur("Aucun stock trouvé pour ce code-barres.");
    } else {
      afficherErreur("Impossible de mettre à jour le stock.");
    }
    if (dom.btnValider) dom.btnValider.disabled = false;
  }
}

// =============================================================================
// 7. Pot commun & événements globaux
// =============================================================================
function filtrerParCodeBarre(codeBarre) {
  if (!stockTable) return;
  const valeur = codeBarre ? String(codeBarre).trim() : "";
  stockTable.setHeaderFilterValue("codeBarre", valeur);
}

async function reprendreProduitStockDepuisPotCommun(detail = {}) {
  const { produitId, venteId } = detail ?? {};

  if (venteId || !produitId) {
    console.warn("Impossible de filtrer le stock depuis le pot commun : venteId present ou produitId manquant.");
    return;
  }

  try {
    const produit = await vm.chargerProduitParId(produitId);
    if (!produit?.codeBarre) {
      afficherErreur("Produit ou code-barres introuvable.");
      return;
    }

    filtrerParCodeBarre(produit.codeBarre);
  } catch {
    afficherErreur("Impossible de récupérer le produit pour le filtre.");
  }
}

document.addEventListener(EVENEMENT_POT_COMMUN_REPRENDRE, event => {
  void reprendreProduitStockDepuisPotCommun(event.detail);
});
