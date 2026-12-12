import { createHistoriqueVM } from "../viewModel/historiqueVM.js";
import { imprimerTicketCaisse } from "../ticket.js";
import { DEVISE_PAR_DEFAUT } from "../constants.js";

const vm = createHistoriqueVM();

let grilleVentes = null;
let grilleLignes = null;
let grillePaiements = null;

// ── DOM elements (cached once) ──────────────────────────────────────────────
const typePeriodeEl        = document.getElementById("type-periode");
const valeurPeriodeEl      = document.getElementById("valeur-periode");
const produitEl            = document.getElementById("produit");
const codeBarreEl          = document.getElementById("code-barre");
const filtreCaisseEl       = document.getElementById("filtre-caisse");
const boutonReinitialiser  = document.getElementById("btn-reinitialiser");
const boutonImprimer       = document.getElementById("btn-imprimer");
const boutonImprimerSel    = document.getElementById("btn-imprimer-selection");
const boutonPotCommunSel   = document.getElementById("btn-pot-commun-selection");
const groupeValeur         = document.querySelector(".filtre-periode-valeur");
const labelValeur          = groupeValeur?.querySelector("label");
const detailVide           = document.getElementById("detail-vide");
const detailContenu        = document.getElementById("detail-contenu");
const detailDate           = document.getElementById("detail-date");
const detailCodeBarre      = document.getElementById("detail-code-barre");
const detailTotal          = document.getElementById("detail-total");
const detailDeviseCaisse   = document.getElementById("detail-devise-caisse");


// ── Init ────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  void initialiserPageHistorique();
});

async function initialiserPageHistorique() {
  initialiserEvenementsFiltres();
  changerTypePeriode();

  try {
    const ventes = await vm.chargerVentes();
    remplirFiltreCaisses(ventes);
    creerGrilleVentes(vm.versLignesGrilleVentes(ventes));

    if (ventes.length > 0) {
      selectionnerVenteSurPage(ventes[0].id);
    }
  } catch (error) {
    console.error("Erreur lors du chargement des ventes :", error);
  }
}

function initialiserEvenementsFiltres() {
  boutonImprimerSel?.addEventListener("click", () => {
    const vente = vm.getVenteSelectionnee();
    if (!vente) {
      alert("Veuillez sélectionner une vente dans la liste.");
      return;
    }
    imprimerTicketCaisse(vente.toTicketData());
  });

  boutonPotCommunSel?.addEventListener("click", () => {
    const vente = vm.getVenteSelectionnee();
    if (!vente) {
      alert("Veuillez sélectionner une vente dans la liste.");
      return;
    }
    vm.synchroniserPotCommun(true);
  });

  typePeriodeEl.addEventListener("change", () => {
    changerTypePeriode();
    appliquerFiltresSurPage();
  });

  valeurPeriodeEl.addEventListener("change", appliquerFiltresSurPage);
  filtreCaisseEl?.addEventListener("change", appliquerFiltresSurPage);
  produitEl.addEventListener("input", appliquerFiltresSurPage);
  codeBarreEl.addEventListener("input", appliquerFiltresSurPage);
  boutonImprimer.addEventListener("click", imprimerHistoriqueSurPage);
  boutonReinitialiser.addEventListener("click", reinitialiserFiltresSurPage);
}

function changerTypePeriode() {
  const type = typePeriodeEl.value;
  valeurPeriodeEl.value = "";

  if (type === "jour") {
    valeurPeriodeEl.type = "date";
    valeurPeriodeEl.placeholder = "";
    if (labelValeur) labelValeur.textContent = "Date";
    if (groupeValeur) groupeValeur.style.display = "block";
  } else if (type === "mois") {
    valeurPeriodeEl.type = "month";
    valeurPeriodeEl.placeholder = "";
    if (labelValeur) labelValeur.textContent = "Mois";
    if (groupeValeur) groupeValeur.style.display = "block";
  } else if (type === "annee") {
    valeurPeriodeEl.type = "number";
    valeurPeriodeEl.placeholder = "Ex. 2026";
    valeurPeriodeEl.min = "2000";
    valeurPeriodeEl.max = "2100";
    if (labelValeur) labelValeur.textContent = "Année";
    if (groupeValeur) groupeValeur.style.display = "block";
  } else {
    if (groupeValeur) groupeValeur.style.display = "none";
  }
}

function remplirFiltreCaisses(ventes) {
  if (!filtreCaisseEl) return;

  const valeurPrecedente = filtreCaisseEl.value;
  const caisses = new Map();

  for (const vente of ventes ?? []) {
    if (vente.caisseId != null && !caisses.has(vente.caisseId)) {
      caisses.set(vente.caisseId, vente.nomCaisse ?? "Sans nom");
    }
  }

  filtreCaisseEl.innerHTML = `<option value="">Toutes les caisses</option>`;

  for (const [id, nom] of caisses.entries()) {
    const option = document.createElement("option");
    option.value = String(id);
    option.textContent = `${id}: ${nom}`;
    filtreCaisseEl.appendChild(option);
  }

  if (valeurPrecedente && caisses.has(Number(valeurPrecedente))) {
    filtreCaisseEl.value = valeurPrecedente;
  }
}

function appliquerFiltresSurPage() {
  const typePeriode   = typePeriodeEl.value;
  const valeurPeriode = valeurPeriodeEl.value;
  const produit       = produitEl.value.trim();
  const codeBarre     = codeBarreEl.value.trim();

  const caisseId = filtreCaisseEl?.value ?? "";
  const ventesFiltrees = vm.filtrer({ typePeriode, valeurPeriode, produit, codeBarre, caisseId });

  grilleVentes?.setData(vm.versLignesGrilleVentes(ventesFiltrees));

  if (ventesFiltrees.length > 0) {
    selectionnerVenteSurPage(ventesFiltrees[0].id);
  } else {
    vm.selectionner(null);
    detailVide.style.display = "block";
    detailContenu.style.display = "none";
    vm.synchroniserPotCommun(false);
  }
}

function reinitialiserFiltresSurPage() {
  typePeriodeEl.value = "";
  valeurPeriodeEl.value = "";
  produitEl.value = "";
  codeBarreEl.value = "";
  if (filtreCaisseEl) filtreCaisseEl.value = "";
  changerTypePeriode();
  appliquerFiltresSurPage();
}

function creerGrilleVentes(donneesInitiales) {
  grilleVentes = new Tabulator("#liste-ventes", {
    data: donneesInitiales,
    index: "id",
    layout: "fitColumns",
    height: "400px",
    placeholder: "Aucune vente",
    columns: [
      {
        title: "Date",
        field: "date",
        formatter: cell => cell.getValue()
          ? new Date(cell.getValue()).toLocaleString("fr-FR")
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
    grilleLignes = new Tabulator("#detail-lignes", {
      data: lignesAplaties,
      layout: "fitColumns",
      height: "200px",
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
    grillePaiements = new Tabulator("#detail-paiements", {
      data: paiementsAplatis,
      layout: "fitColumns",
      height: "150px",
      placeholder: "Aucun paiement",
      columns: [
        { title: "Paiement", field: "libelle" }
      ]
    });
    return;
  }

  grillePaiements.setData(paiementsAplatis);
}

function selectionnerVenteSurPage(id) {
  const vente = vm.selectionner(id);
  if (!vente) return;

  const devise = vente.deviseCaisse || DEVISE_PAR_DEFAUT;

  detailVide.style.display = "none";
  detailContenu.style.display = "block";

  detailDate.textContent = vente.date
    ? new Date(vente.date).toLocaleString("fr-FR")
    : "";
  detailCodeBarre.textContent = vente.codeBarre || "N/A";
  detailTotal.textContent = vm.formaterMontant(vente.total, devise);
  detailDeviseCaisse.textContent = devise;

  creerOuMettreAJourGrilleLignes(vente.lignes, devise);
  creerOuMettreAJourGrillePaiements(vente.paiements, devise);
  vm.synchroniserPotCommun(false);
}

function imprimerHistoriqueSurPage() {
  const ventesAImprimer = grilleVentes?.getData() ?? [];

  if (ventesAImprimer.length === 0) {
    alert("Aucune vente à imprimer.");
    return;
  }

  const fenetre = window.open("", "_blank");
  if (!fenetre) {
    alert("La fenêtre d'impression a été bloquée par le navigateur.");
  }
  // TODO: remplir la fenêtre et lancer l'impression
}