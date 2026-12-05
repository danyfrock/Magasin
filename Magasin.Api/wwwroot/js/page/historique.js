import { createHistoriqueVM } from "../viewModel/historiqueVM.js";
import { imprimerTicketCaisse } from "../ticket.js";

const vm = createHistoriqueVM();

let grilleVentes = null;
let grilleLignes = null;
let grillePaiements = null;

document.addEventListener("DOMContentLoaded", () => {
  void initialiserPageHistorique();
});

async function initialiserPageHistorique() {
  initialiserEvenementsFiltres();
  changerTypePeriode();

  try {
    const ventes = await vm.chargerVentes();
    creerGrilleVentes(vm.versLignesGrilleVentes(ventes));

    if (ventes.length > 0) {
      selectionnerVenteSurPage(ventes[0].id);
    }
  } catch (error) {
    console.error("Erreur lors du chargement des ventes :", error);
  }
}

function initialiserEvenementsFiltres() {
  const typePeriode = document.getElementById("type-periode");
  const valeurPeriode = document.getElementById("valeur-periode");
  const produit = document.getElementById("produit");
  const boutonReinitialiser = document.getElementById("btn-reinitialiser");
  const boutonImprimer = document.getElementById("btn-imprimer");

  document.getElementById("btn-imprimer-selection")?.addEventListener("click", () => {
    const vente = vm.getVenteSelectionnee();
    if (!vente) {
      alert("Veuillez sélectionner une vente dans la liste.");
      return;
    }
    imprimerTicketCaisse(vente.toTicketData());
  });

  document.getElementById("btn-pot-commun-selection")?.addEventListener("click", () => {
    const vente = vm.getVenteSelectionnee();
    if (!vente) {
      alert("Veuillez sélectionner une vente dans la liste.");
      return;
    }
    vm.synchroniserPotCommun(true);
  });

  typePeriode.addEventListener("change", () => {
    changerTypePeriode();
    appliquerFiltresSurPage();
  });

  valeurPeriode.addEventListener("change", appliquerFiltresSurPage);
  produit.addEventListener("input", appliquerFiltresSurPage);
  boutonImprimer.addEventListener("click", imprimerHistoriqueSurPage);
  boutonReinitialiser.addEventListener("click", reinitialiserFiltresSurPage);
}

function changerTypePeriode() {
  const typePeriode = document.getElementById("type-periode");
  const valeurPeriode = document.getElementById("valeur-periode");
  const groupeValeur = document.querySelector(".filtre-periode-valeur");
  const label = groupeValeur.querySelector("label");
  const type = typePeriode.value;

  valeurPeriode.value = "";

  if (type === "jour") {
    valeurPeriode.type = "date";
    valeurPeriode.placeholder = "";
    label.textContent = "Date";
    groupeValeur.style.display = "block";
  } else if (type === "mois") {
    valeurPeriode.type = "month";
    valeurPeriode.placeholder = "";
    label.textContent = "Mois";
    groupeValeur.style.display = "block";
  } else if (type === "annee") {
    valeurPeriode.type = "number";
    valeurPeriode.placeholder = "Ex. 2026";
    valeurPeriode.min = "2000";
    valeurPeriode.max = "2100";
    label.textContent = "Année";
    groupeValeur.style.display = "block";
  } else {
    groupeValeur.style.display = "none";
  }
}

function appliquerFiltresSurPage() {
  const typePeriode = document.getElementById("type-periode").value;
  const valeurPeriode = document.getElementById("valeur-periode").value;
  const produit = document.getElementById("produit").value.trim();

  const ventesFiltrees = vm.filtrer({ typePeriode, valeurPeriode, produit });
  grilleVentes?.setData(vm.versLignesGrilleVentes(ventesFiltrees));

  if (ventesFiltrees.length > 0) {
    selectionnerVenteSurPage(ventesFiltrees[0].id);
  } else {
    vm.selectionner(null);
    document.getElementById("detail-vide").style.display = "block";
    document.getElementById("detail-contenu").style.display = "none";
    vm.synchroniserPotCommun(false);
  }
}

function reinitialiserFiltresSurPage() {
  document.getElementById("type-periode").value = "";
  document.getElementById("valeur-periode").value = "";
  document.getElementById("produit").value = "";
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
        formatter: cell => cell.getValue() ? new Date(cell.getValue()).toLocaleString("fr-FR") : ""
      },
      {
        title: "Total",
        field: "total",
        formatter: cell => {
          const vente = cell.getRow().getData();
          return `${cell.getValue()} ${vente.deviseCaisse || "XOF"}`;
        }
      },
      {
        title: "Devise",
        field: "deviseCaisse"
      },
      {
        title: "Articles",
        field: "nombreArticles"
      }
    ]
  });

  grilleVentes.on("cellClick", (_event, cell) => {
    const vente = cell.getRow().getData();
    selectionnerVenteSurPage(vente.id);
  });
}

function creerOuMettreAJourGrilleLignes(lignes, devise) {
  const lignesAplaties = lignes.map(ligne => ({
    produitNom: ligne.produit.nom,
    quantite: ligne.quantite,
    prixUnitaire: ligne.produit.prix,
    sousTotal: ligne.sousTotal,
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
        { title: "Qté", field: "quantite" },
        {
          title: "Prix unit.",
          field: "prixUnitaire",
          formatter: cell => {
            const row = cell.getRow().getData();
            return `${cell.getValue()} ${row.devise || "XOF"}`;
          }
        },
        {
          title: "Sous-total",
          field: "sousTotal",
          formatter: cell => {
            const row = cell.getRow().getData();
            return `${cell.getValue()} ${row.devise || "XOF"}`;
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
    moyenPaiement: p.mode,
    montant: p.montant,
    devise: p.devise,
    montantOriginal: p.montantOriginal,
    deviseCaisse
  }));

  if (!grillePaiements) {
    grillePaiements = new Tabulator("#detail-paiements", {
      data: paiementsAplatis,
      layout: "fitColumns",
      height: "150px",
      placeholder: "Aucun paiement",
      columns: [
        {
          title: "Moyen",
          field: "moyenPaiement",
          formatter: cell => String(cell.getValue() || "").toUpperCase()
        },
        {
          title: "Montant",
          field: "montant",
          formatter: cell => {
            const p = cell.getRow().getData();
            const d = p.deviseCaisse || "XOF";
            if (p.devise && p.devise !== d) {
              return `${p.montantOriginal} ${p.devise} → <strong>${p.montant} ${d}</strong>`;
            }
            return `${cell.getValue()} ${d}`;
          }
        }
      ]
    });
    return;
  }

  grillePaiements.setData(paiementsAplatis);
}

function selectionnerVenteSurPage(id) {
  const vente = vm.selectionner(id);
  if (!vente) return;

  const devise = vente.deviseCaisse || "XOF";

  document.getElementById("detail-vide").style.display = "none";
  document.getElementById("detail-contenu").style.display = "block";

  document.getElementById("detail-date").textContent = vente.date
    ? new Date(vente.date).toLocaleString("fr-FR")
    : "";
  document.getElementById("detail-total").textContent = `${vente.total} ${devise}`;
  document.getElementById("detail-devise-caisse").textContent = devise;
  document.getElementById("detail-taux-change").textContent = vente.tauxChangeId || "N/A";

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
}