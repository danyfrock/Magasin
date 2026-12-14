/**
 * =============================================================================
 * HISTORIQUE DES VENTES
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes, état partagé & sélecteurs DOM
 * 3. Filtres, sélection & détail de vente
 * 4. Grilles Tabulator (ventes, lignes, paiements)
 * 5. Événements & initialisation
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createHistoriqueVM } from "../viewModel/historiqueVM.js";
import { imprimerTicketCaisse } from "../ticket.js";
import { DEVISE_PAR_DEFAUT } from "../constants.js";

// =============================================================================
// 2. Constantes, état partagé & sélecteurs DOM
// =============================================================================
const LOCALE_DATE_FR = "fr-FR";
const SELECTEUR_GRILLE_VENTES = "#liste-ventes";
const SELECTEUR_GRILLE_LIGNES = "#detail-lignes";
const SELECTEUR_GRILLE_PAIEMENTS = "#detail-paiements";
const HAUTEUR_GRILLE_VENTES = "400px";
const HAUTEUR_GRILLE_LIGNES = "200px";
const HAUTEUR_GRILLE_PAIEMENTS = "150px";
const ANNEE_MIN = "2000";
const ANNEE_MAX = "2100";
const PLACEHOLDER_ANNEE = "Ex. 2026";
const MESSAGE_SELECTION_VENTE_REQUISE = "Veuillez sélectionner une vente dans la liste.";

const vm = createHistoriqueVM();

let grilleVentes = null;
let grilleLignes = null;
let grillePaiements = null;

const groupeValeur = document.querySelector(".filtre-periode-valeur");

const dom = {
  typePeriode:        document.getElementById("type-periode"),
  valeurPeriode:      document.getElementById("valeur-periode"),
  produit:            document.getElementById("produit"),
  codeBarre:          document.getElementById("code-barre"),
  filtreCaisse:       document.getElementById("filtre-caisse"),
  boutonReinitialiser:  document.getElementById("btn-reinitialiser"),
  boutonImprimerSel:    document.getElementById("btn-imprimer-selection"),
  boutonPotCommunSel:   document.getElementById("btn-pot-commun-selection"),
  groupeValeur,
  labelValeur:        groupeValeur?.querySelector("label") ?? null,
  detailVide:         document.getElementById("detail-vide"),
  detailContenu:      document.getElementById("detail-contenu"),
  detailDate:         document.getElementById("detail-date"),
  detailCodeBarre:    document.getElementById("detail-code-barre"),
  detailTotal:        document.getElementById("detail-total"),
  detailDeviseCaisse: document.getElementById("detail-devise-caisse"),
};

// =============================================================================
// 3. Filtres, sélection & détail de vente
// =============================================================================
function changerTypePeriode() {
  if (!dom.typePeriode || !dom.valeurPeriode) return;

  const type = dom.typePeriode.value;
  dom.valeurPeriode.value = "";

  if (type === "jour") {
    dom.valeurPeriode.type = "date";
    dom.valeurPeriode.placeholder = "";
    if (dom.labelValeur) dom.labelValeur.textContent = "Date";
    if (dom.groupeValeur) dom.groupeValeur.style.display = "block";
  } else if (type === "mois") {
    dom.valeurPeriode.type = "month";
    dom.valeurPeriode.placeholder = "";
    if (dom.labelValeur) dom.labelValeur.textContent = "Mois";
    if (dom.groupeValeur) dom.groupeValeur.style.display = "block";
  } else if (type === "annee") {
    dom.valeurPeriode.type = "number";
    dom.valeurPeriode.placeholder = PLACEHOLDER_ANNEE;
    dom.valeurPeriode.min = ANNEE_MIN;
    dom.valeurPeriode.max = ANNEE_MAX;
    if (dom.labelValeur) dom.labelValeur.textContent = "Année";
    if (dom.groupeValeur) dom.groupeValeur.style.display = "block";
  } else if (dom.groupeValeur) {
    dom.groupeValeur.style.display = "none";
  }
}

function remplirFiltreCaisses(caisses) {
  if (!dom.filtreCaisse) return;

  dom.filtreCaisse.innerHTML = `<option value="">Toutes les caisses</option>`;

  for (const caisse of caisses ?? []) {
    const option = document.createElement("option");
    option.value = String(caisse.id);
    option.textContent = `${caisse.id}: ${caisse.nom}`;
    dom.filtreCaisse.appendChild(option);
  }
}

function appliquerFiltresSurPage() {
  const typePeriode   = dom.typePeriode?.value ?? "";
  const valeurPeriode = dom.valeurPeriode?.value ?? "";
  const produit       = dom.produit?.value.trim() ?? "";
  const codeBarre     = dom.codeBarre?.value.trim() ?? "";
  const caisseId      = dom.filtreCaisse?.value ?? "";

  const ventesFiltrees = vm.filtrer({ typePeriode, valeurPeriode, produit, codeBarre, caisseId });

  grilleVentes?.setData(vm.versLignesGrilleVentes(ventesFiltrees));

  if (ventesFiltrees.length > 0) {
    selectionnerVenteSurPage(ventesFiltrees[0].id);
  } else {
    vm.selectionner(null);
    if (dom.detailVide) dom.detailVide.style.display = "block";
    if (dom.detailContenu) dom.detailContenu.style.display = "none";
    vm.synchroniserPotCommun(false);
  }
}

function reinitialiserFiltresSurPage() {
  if (dom.typePeriode) dom.typePeriode.value = "";
  if (dom.valeurPeriode) dom.valeurPeriode.value = "";
  if (dom.produit) dom.produit.value = "";
  if (dom.codeBarre) dom.codeBarre.value = "";
  if (dom.filtreCaisse) dom.filtreCaisse.value = "";
  changerTypePeriode();
  appliquerFiltresSurPage();
}

function selectionnerVenteSurPage(id) {
  const vente = vm.selectionner(id);
  if (!vente) return;

  const devise = vente.deviseCaisse || DEVISE_PAR_DEFAUT;

  if (dom.detailVide) dom.detailVide.style.display = "none";
  if (dom.detailContenu) dom.detailContenu.style.display = "block";

  if (dom.detailDate) {
    dom.detailDate.textContent = vente.date
      ? new Date(vente.date).toLocaleString(LOCALE_DATE_FR)
      : "";
  }
  if (dom.detailCodeBarre) dom.detailCodeBarre.textContent = vente.codeBarre || "N/A";
  if (dom.detailTotal) dom.detailTotal.textContent = vm.formaterMontant(vente.total, devise);
  if (dom.detailDeviseCaisse) dom.detailDeviseCaisse.textContent = devise;

  creerOuMettreAJourGrilleLignes(vente.lignes, devise);
  creerOuMettreAJourGrillePaiements(vente.paiements, devise);
  vm.synchroniserPotCommun(false);
}

// ===========================================================================
// 4. Grilles Tabulator (ventes, lignes, paiements)
// ===========================================================================
function creerGrilleVentes(donneesInitiales) {
  grilleVentes = new Tabulator(SELECTEUR_GRILLE_VENTES, {
    data: donneesInitiales,
    index: "id",
    layout: "fitColumns",
    height: HAUTEUR_GRILLE_VENTES,
    placeholder: "Aucune vente",
    columns: [
      {
        title: "Date",
        field: "date",
        formatter: cell => cell.getValue()
          ? new Date(cell.getValue()).toLocaleString(LOCALE_DATE_FR)
          : ""
      },
      {
        title: "Total",
        field: "total",
        formatter: cell => {
          const vente = cell.getRow().getData();
          return vm.formaterMontant(cell.getValue(), vente.deviseCaisse);
        }
      },
      { title: "Devise",   field: "deviseCaisse" },
      { title: "Articles", field: "nombreArticles" },
      { title: "Caisse",   field: "libelleCaisse" }
    ]
  });

  grilleVentes.on("cellClick", (_event, cell) => {
    selectionnerVenteSurPage(cell.getRow().getData().id);
  });
}

function creerOuMettreAJourGrilleLignes(lignes, devise) {
  const lignesAplaties = lignes.map(ligne => ({
    produitNom:   ligne.produit.nom,
    quantite:     ligne.quantite,
    prixUnitaire: ligne.produit.prix,
    sousTotal:    ligne.sousTotal,
    devise
  }));

  if (!grilleLignes) {
    grilleLignes = new Tabulator(SELECTEUR_GRILLE_LIGNES, {
      data: lignesAplaties,
      layout: "fitColumns",
      height: HAUTEUR_GRILLE_LIGNES,
      placeholder: "Aucun article",
      columns: [
        { title: "Produit", field: "produitNom" },
        { title: "Qté",     field: "quantite" },
        {
          title: "Prix unit.",
          field: "prixUnitaire",
          formatter: cell => {
            const row = cell.getRow().getData();
            return vm.formaterMontant(cell.getValue(), row.devise);
          }
        },
        {
          title: "Sous-total",
          field: "sousTotal",
          formatter: cell => {
            const row = cell.getRow().getData();
            return vm.formaterMontant(cell.getValue(), row.devise);
          }
        }
      ]
    });
    return;
  }

  grilleLignes.setData(lignesAplaties);
}

function creerOuMettreAJourGrillePaiements(paiements, deviseCaisse) {
  const paiementsAplatis = paiements.map(p => ({
    libelle: vm.formaterPaiement(p, deviseCaisse)
  }));

  if (!grillePaiements) {
    grillePaiements = new Tabulator(SELECTEUR_GRILLE_PAIEMENTS, {
      data: paiementsAplatis,
      layout: "fitColumns",
      height: HAUTEUR_GRILLE_PAIEMENTS,
      placeholder: "Aucun paiement",
      columns: [
        { title: "Paiement", field: "libelle" }
      ]
    });
    return;
  }

  grillePaiements.setData(paiementsAplatis);
}

// ===========================================================================
// 5. Événements & initialisation
// ===========================================================================
function initialiserEvenementsFiltres() {
  dom.boutonImprimerSel?.addEventListener("click", () => {
    const vente = vm.getVenteSelectionnee();
    if (!vente) {
      alert(MESSAGE_SELECTION_VENTE_REQUISE);
      return;
    }
    imprimerTicketCaisse(vente.toTicketData());
  });

  dom.boutonPotCommunSel?.addEventListener("click", () => {
    const vente = vm.getVenteSelectionnee();
    if (!vente) {
      alert(MESSAGE_SELECTION_VENTE_REQUISE);
      return;
    }
    vm.synchroniserPotCommun(true);
  });

  dom.typePeriode?.addEventListener("change", () => {
    changerTypePeriode();
    appliquerFiltresSurPage();
  });

  dom.valeurPeriode?.addEventListener("change", appliquerFiltresSurPage);
  dom.filtreCaisse?.addEventListener("change", appliquerFiltresSurPage);
  dom.produit?.addEventListener("input", appliquerFiltresSurPage);
  dom.codeBarre?.addEventListener("input", appliquerFiltresSurPage);
  dom.boutonReinitialiser?.addEventListener("click", reinitialiserFiltresSurPage);
}

async function initialiserPageHistorique() {
  initialiserEvenementsFiltres();
  changerTypePeriode();

  try {
    const [caisses, ventes] = await Promise.all([
      vm.chargerCaisses(),
      vm.chargerVentes()
    ]);

    remplirFiltreCaisses(caisses);
    creerGrilleVentes(vm.versLignesGrilleVentes(ventes));

    if (ventes.length > 0) {
      selectionnerVenteSurPage(ventes[0].id);
    }
  } catch (error) {
    console.error("Erreur lors du chargement de l'historique :", error);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  void initialiserPageHistorique();
});
