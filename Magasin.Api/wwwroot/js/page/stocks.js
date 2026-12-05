import { createStocksVM } from "../viewModel/stocksVM.js";

const vm = createStocksVM();
let stockTable = null;

document.addEventListener("DOMContentLoaded", () => {
  void initialiserPageStocks();
});

async function initialiserPageStocks() {
  initialiserGrille();
  initialiserFormulaire();
  await chargerStocksSurPage();
}

function initialiserGrille() {
  stockTable = new Tabulator("#stock-table", {
    layout: "fitColumns",
    pagination: true,
    paginationSize: 15,
    paginationSizeSelector: [10, 15, 25, 50],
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

  document.getElementById("btn-imprimer")?.addEventListener("click", imprimerEtiquettesSurPage);
}

function imprimerEtiquettesSurPage() {
  if (!stockTable) return;

  const donneesFiltrees = stockTable.getData("active");
  const printArea = document.getElementById("print-area");
  if (!printArea) return;

  const etiquettes = vm.construireEtiquettes(donneesFiltrees);
  printArea.replaceChildren();

  if (etiquettes.length === 0) {
    alert("Aucune étiquette à imprimer pour ce filtre (quantités à 0 ou aucun résultat).");
    return;
  }

  const fragment = document.createDocumentFragment();

  etiquettes.forEach(etiquette => {
    const etiquetteDiv = document.createElement("div");
    etiquetteDiv.className = "etiquette";

    const nomDiv = document.createElement("div");
    nomDiv.className = "etiquette-nom";
    nomDiv.textContent = etiquette.nom;
    etiquetteDiv.append(nomDiv);

    if (etiquette.scannableCodebarre) {
      const img = document.createElement("img");
      img.src = `data:image/png;base64,${etiquette.scannableCodebarre}`;
      img.alt = etiquette.codeBarre || "Code-barres";
      etiquetteDiv.append(img);
    }

    fragment.append(etiquetteDiv);
  });

  printArea.append(fragment);
  window.print();
}

function initialiserFormulaire() {
  const codeBarre = document.getElementById("code-barre");
  const quantite = document.getElementById("quantite");
  const formulaire = document.getElementById("stock-form");
  const boutonAnnuler = document.getElementById("btn-annuler");

  codeBarre?.addEventListener("input", () => {
    void verifierFormulaire();
  });

  quantite?.addEventListener("input", () => {
    void verifierFormulaire();
  });

  formulaire?.addEventListener("submit", event => {
    void mettreAJourStockSurPage(event);
  });

  boutonAnnuler?.addEventListener("click", nettoyerFormulaire);
}

async function chargerStocksSurPage() {
  try {
    const stocks = await vm.chargerStocks();
    stockTable?.setData(vm.versLignesGrille(stocks));
  } catch {
    afficherErreur("Impossible de charger les stocks.");
  }
}

async function verifierFormulaire() {
  const codeBarre = document.getElementById("code-barre")?.value.trim() ?? "";
  const quantite = document.getElementById("quantite")?.value ?? "";
  const boutonValider = document.getElementById("btn-valider");
  const message = document.getElementById("message-validation");

  if (boutonValider) boutonValider.disabled = true;
  if (message) message.textContent = "";

  if (codeBarre === "") {
    if (message) message.textContent = "Saisir un code-barres.";
    return;
  }

  if (quantite === "") {
    if (message) message.textContent = "Saisir une quantité.";
    return;
  }

  if (!Number.isInteger(Number(quantite))) {
    if (message) message.textContent = "La quantité doit être un nombre entier.";
    return;
  }

  try {
    await vm.verifierCodeBarre(codeBarre);
    if (boutonValider) boutonValider.disabled = false;
    if (message) message.textContent = "";
  } catch {
    if (boutonValider) boutonValider.disabled = true;
    if (message) message.textContent = "Code-barres introuvable.";
  }
}

async function mettreAJourStockSurPage(event) {
  event.preventDefault();

  const codeBarre = document.getElementById("code-barre")?.value.trim() ?? "";
  const quantite = Number(document.getElementById("quantite")?.value);
  const boutonValider = document.getElementById("btn-valider");

  if (codeBarre === "" || !Number.isInteger(quantite)) return;

  if (boutonValider) boutonValider.disabled = true;

  try {
    await vm.mettreAJourStock(codeBarre, quantite);
    afficherSucces();
    nettoyerFormulaire();
    await chargerStocksSurPage();
  } catch (error) {
    if (error?.response && error.response.status === 404) {
      afficherErreur("Aucun stock trouvé pour ce code-barres.");
    } else {
      afficherErreur("Impossible de mettre à jour le stock.");
    }
    if (boutonValider) boutonValider.disabled = false;
  }
}

function nettoyerFormulaire() {
  document.getElementById("stock-form")?.reset();
  const boutonValider = document.getElementById("btn-valider");
  if (boutonValider) boutonValider.disabled = true;
}

function afficherSucces() {
  const message = document.getElementById("message-succes");
  if (!message) return;
  message.textContent = "✓ Stock mis à jour";
  message.classList.add("visible");

  setTimeout(() => {
    message.classList.remove("visible");
  }, 2500);
}

function afficherErreur(messageTexte) {
  alert(messageTexte);
}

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

document.addEventListener("pot-commun:reprendre", event => {
  void reprendreProduitStockDepuisPotCommun(event.detail);
});