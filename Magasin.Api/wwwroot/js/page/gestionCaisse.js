/**
 * =============================================================================
 * GESTION DES CAISSES
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes, état partagé & sélecteurs DOM
 * 3. Formatage & grille Tabulator
 * 4. Formulaire, impression & actions CRUD
 * 5. Événements & initialisation
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createGestionCaisseVM } from "../viewModel/gestionCaisseVM.js";
import { CaisseCreateModel } from "../model/caisseCreateModel.js";
import { imprimerPlancheEtiquettes } from "../impressionEtiquettes.js";

// =============================================================================
// 2. Constantes, état partagé & sélecteurs DOM
// =============================================================================
const SELECTEUR_TABLE_CAISSES = "#table-caisses";
const TITRE_NOUVELLE_CAISSE = "Nouvelle caisse";
const TITRE_ETIQUETTES_CAISSES = "Étiquettes caisses";
const LIBELLE_SCANNABLE_GENERE = "Généré (PNG)";
const MESSAGE_AUCUNE_ETIQUETTE = "Aucune caisse active à imprimer.";

const vm = createGestionCaisseVM();
let caisseEnEdition = null;

const dom = {
  titre:          document.getElementById("titre-formulaire-caisse"),
  form:           document.getElementById("form-caisse"),
  nom:            document.getElementById("input-caisse-nom"),
  codeBarre:      document.getElementById("input-caisse-codebarre"),
  scannable:      document.getElementById("input-caisse-scannable"),
  btnAnnuler:     document.getElementById("btnAnnulerCaisse"),
  btnImprimer:    document.getElementById("btnImprimerEtiquettes"),
  zoneImpression: document.getElementById("print-area") || document.getElementById("zone-impression-etiquettes"),
  chkInactives:   document.getElementById("chkAfficherInactives"),
};

// =============================================================================
// 3. Formatage & grille Tabulator
// =============================================================================
function formaterScannable(cell) {
  const b64 = cell.getValue();
  if (!b64) return "-";
  return `<img src="data:image/png;base64,${b64}" alt="Code-barres" style="max-height:36px;">`;
}

const tableCaisses = new Tabulator(SELECTEUR_TABLE_CAISSES, {
  layout: "fitColumns",
  placeholder: "Aucune caisse enregistrée",
  columns: [
    { title: "Nom", field: "nom", headerFilter: "input", headerFilterPlaceholder: "Filtrer..." },
    { title: "Code-barres", field: "codeBarre", width: 180, headerFilter: "input", headerFilterPlaceholder: "Code..." },
    { title: "Scannable", field: "scannableCodebarre", width: 190, formatter: formaterScannable },
    {
      title: "Active",
      field: "estActive",
      width: 100,
      hozAlign: "center",
      formatter: c => (c.getValue() ? "✔" : "✖")
    },
    {
      title: "Modifier",
      headerSort: false,
      width: 120,
      hozAlign: "center",
      formatter: () => '<button type="button" class="btn btn-secondary">Modifier</button>',
      cellClick: (_e, cell) => passerEnEdition(cell.getRow().getData())
    },
    {
      title: "Supprimer",
      headerSort: false,
      width: 120,
      hozAlign: "center",
      formatter: () => '<button type="button" class="btn btn-annuler">Supprimer</button>',
      cellClick: async (_e, cell) => supprimerCaisse(cell.getRow().getData())
    }
  ]
});

// =============================================================================
// 4. Formulaire, impression & actions CRUD
// =============================================================================
function rafraichirVue() {
  const inclureInactives = Boolean(dom.chkInactives?.checked);
  const lignes = inclureInactives
    ? vm.caisses
    : (vm.caisses ?? []).filter(c => c.estActive !== false);
  tableCaisses.replaceData(lignes);
}

function reinitialiserFormulaire() {
  caisseEnEdition = null;
  if (dom.titre) dom.titre.textContent = TITRE_NOUVELLE_CAISSE;
  dom.form?.reset();
  dom.nom?.focus();
}

function passerEnEdition(caisse) {
  caisseEnEdition = caisse;
  if (dom.titre) dom.titre.textContent = `Modifier la caisse : ${caisse.nom}`;
  if (dom.nom) dom.nom.value = caisse.nom ?? "";
  if (dom.codeBarre) dom.codeBarre.value = caisse.codeBarre ?? "";
  if (dom.scannable) dom.scannable.value = caisse.scannableCodebarre ? LIBELLE_SCANNABLE_GENERE : "";
  dom.nom?.focus();
}

function imprimerEtiquettes() {
  const source = caisseEnEdition ? [caisseEnEdition] : tableCaisses.getData("active");
  const etiquettes = vm.construireEtiquettes(source).map(etiquette => ({
    titre: etiquette.nom ?? "",
    codeBarre: etiquette.codeBarre,
    scannableCodebarre: etiquette.scannableCodebarre
  }));

  if (etiquettes.length === 0) {
    alert(MESSAGE_AUCUNE_ETIQUETTE);
    return;
  }

  imprimerPlancheEtiquettes(etiquettes, { titrePage: TITRE_ETIQUETTES_CAISSES });
}

async function enregistrerCaisse(event) {
  event.preventDefault();
  const nom = dom.nom?.value.trim() ?? "";
  if (!nom) return dom.nom?.focus();

  if (caisseEnEdition) {
    await vm.modifierCaisse({
      id: caisseEnEdition.id,
      codeBarre: dom.codeBarre?.value.trim() || caisseEnEdition.codeBarre || "",
      nom,
      estActive: caisseEnEdition.estActive ?? true
    });
  } else {
    await vm.creerCaisse(new CaisseCreateModel({ codeBarre: "", nom, estActive: true }));
  }

  reinitialiserFormulaire();
  rafraichirVue();
}

async function supprimerCaisse(caisse) {
  if (!caisse) return;
  const maj = await vm.desactiverCaisse(caisse.id);
  if (caisseEnEdition?.id === maj.id) reinitialiserFormulaire();
  rafraichirVue();
}

// =============================================================================
// 5. Événements & initialisation
// =============================================================================
dom.form?.addEventListener("submit", enregistrerCaisse);
dom.btnAnnuler?.addEventListener("click", reinitialiserFormulaire);
dom.btnImprimer?.addEventListener("click", imprimerEtiquettes);
dom.chkInactives?.addEventListener("change", rafraichirVue);

(async function init() {
  await vm.chargerCaisses();
  rafraichirVue();
})();
