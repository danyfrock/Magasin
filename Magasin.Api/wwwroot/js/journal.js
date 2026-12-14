/**
 * =============================================================================
 * JOURNAL DES MODIFICATIONS
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Constantes & sélecteurs DOM
 * 2. Modale de détails
 * 3. Grille Tabulator & initialisation
 * =============================================================================
 */

// =============================================================================
// 1. Constantes & sélecteurs DOM
// =============================================================================
const ENDPOINT_JOURNALS = "/api/journals";
const SELECTEUR_TABLE_JOURNAL = "#journal-table";
const LOCALE_DATE_FR = "fr-FR";
const PAGINATION_TAILLE_JOURNAL = 20;

const dom = {
  modalDetails:         document.getElementById("modal-details"),
  modalDetailsTitle:    document.getElementById("modal-details-title"),
  modalDetailsBody:     document.getElementById("modal-details-body"),
  btnFermerModalDetails: document.getElementById("btn-fermer-modal-details"),
  tableJournal:         document.querySelector(SELECTEUR_TABLE_JOURNAL),
};

// =============================================================================
// 2. Modale de détails
// =============================================================================
function ouvrirModalDetails(titre, contenu) {
  if (dom.modalDetailsTitle) dom.modalDetailsTitle.textContent = titre;
  if (dom.modalDetailsBody) dom.modalDetailsBody.textContent = contenu || "Aucune valeur";
  dom.modalDetails?.classList.add("visible");
}

function fermerModalDetails() {
  dom.modalDetails?.classList.remove("visible");
}

// =============================================================================
// 3. Grille Tabulator & initialisation
// =============================================================================
function initialiserGrilleJournal() {
  if (!dom.tableJournal) return;

  new Tabulator(dom.tableJournal, {
    ajaxURL: ENDPOINT_JOURNALS,
    layout: "fitColumns",
    pagination: "local",
    paginationSize: PAGINATION_TAILLE_JOURNAL,
    placeholder: "Aucune donnée dans le journal",
    initialSort: [
      { column: "dateUtc", dir: "desc" }
    ],
    columns: [
      {
        title: "Date",
        field: "dateUtc",
        headerFilter: "input",
        formatter: cell => {
          const val = cell.getValue();
          if (!val) return "";
          return new Date(val).toLocaleString(LOCALE_DATE_FR);
        }
      },
      { title: "Utilisateur", field: "nomUtilisateur", headerFilter: "input" },
      { title: "Action", field: "action", headerFilter: "input" },
      { title: "Type", field: "typeEntite", headerFilter: "input" },
      { title: "ID", field: "entiteId", width: 80, headerFilter: "input" },
      {
        title: "Anciennes valeurs",
        field: "anciennesValeurs",
        headerFilter: "input",
        cellClick: (_e, cell) => {
          ouvrirModalDetails("Anciennes valeurs", cell.getValue());
        }
      },
      {
        title: "Nouvelles valeurs",
        field: "nouvellesValeurs",
        headerFilter: "input",
        cellClick: (_e, cell) => {
          ouvrirModalDetails("Nouvelles valeurs", cell.getValue());
        }
      },
      { title: "Poste", field: "nomPoste", headerFilter: "input" }
    ]
  });
}

document.addEventListener("DOMContentLoaded", () => {
  dom.btnFermerModalDetails?.addEventListener("click", fermerModalDetails);
  initialiserGrilleJournal();
});
