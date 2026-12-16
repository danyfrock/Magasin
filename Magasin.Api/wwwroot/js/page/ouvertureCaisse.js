/**
 * =============================================================================
 * OUVERTURE CAISSE PAGE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & sélecteurs DOM
 * 3. État interne
 * 4. Session caisse & sélection caisse
 * 5. Grille Tabulator & billetages
 * 6. Chargement & ouverture caisse
 * 7. Initialisation & événements
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createGestionCaisseVM } from "../viewModel/gestionCaisseVM.js";
import { OuvertureCaisseCreateModel } from "../model/ouvertureCaisseCreateModel.js";
import { creerComposantBilletage } from "../composantBilletage.js";
import { CLE_SESSION_CAISSE } from "../constants.js";

// =============================================================================
// 2. Constantes & sélecteurs DOM
// =============================================================================
const SELECTEUR_ZONE_BILLETAGE = "#zone-composant-billetage";
const SELECTEUR_TABLE_OUVERTURES = "#table-ouvertures";
const EVENEMENT_SESSION_CAISSE_CHANGE = "session-caisse:change";
const LOCALE_DATE_FR = "fr-FR";

const dom = {
  form:             document.getElementById("form-ouverture-caisse"),
  selectCaisse:     document.getElementById("select-caisse-ouverture"),
  inputScan:        document.getElementById("input-scan-caisse"),
  btnReinitialiser: document.getElementById("btn-reinitialiser-ouverture"),
  btnOuvrir:        document.getElementById("btn-ouvrir-caisse"),
  messageErreur:    document.getElementById("message-erreur-ouverture"),
  btnClearCaisse:   document.getElementById("btn-clear-caisse"),
  tableOuvertures:  document.querySelector(SELECTEUR_TABLE_OUVERTURES),
};

// =============================================================================
// 3. État interne
// =============================================================================
const vm = createGestionCaisseVM();
let composantBilletage = null;
let tableOuvertures = null;
let caissesActives = [];
let caissesOuvrables = [];
let tableBilletageOuverture = null;

// =============================================================================
// 4. Session caisse & sélection caisse
// =============================================================================
function afficherErreur(texte = "") {
  if (!dom.messageErreur) return;
  dom.messageErreur.textContent = texte;
}

function effacerSessionCaisse() {
  sessionStorage.removeItem(CLE_SESSION_CAISSE);
  document.dispatchEvent(new CustomEvent(EVENEMENT_SESSION_CAISSE_CHANGE, { detail: null }));
}

function sauvegarderSessionCaisse(session) {
  const normalisee = {
    caisseId: Number(session.caisseId),
    nomCaisse: String(session.nomCaisse ?? "").trim(),
    ouvertureId: session.ouvertureId != null ? Number(session.ouvertureId) : null,
    dateOuverture: session.dateOuverture ?? null
  };
  sessionStorage.setItem(CLE_SESSION_CAISSE, JSON.stringify(normalisee));
  document.dispatchEvent(new CustomEvent(EVENEMENT_SESSION_CAISSE_CHANGE, { detail: normalisee }));
}

function trouverNomCaisse(caisseId) {
  const caisse = caissesActives.find(c => Number(c.id) === Number(caisseId));
  return caisse?.nom ?? `Caisse #${caisseId}`;
}

function calculerCaissesOuvrables(ouvertures = []) {
  const idsDejaOuverts = new Set(
    (ouvertures ?? [])
      .filter(o => Boolean(o.estOuverte))
      .map(o => Number(o.caisseId))
  );

  return caissesActives.filter(c => !idsDejaOuverts.has(Number(c.id)));
}

function peuplerListeCaisses() {
  if (!dom.selectCaisse) return;

  const valeurCourante = dom.selectCaisse.value;
  dom.selectCaisse.replaceChildren();

  const optionVide = document.createElement("option");
  optionVide.value = "";
  optionVide.textContent = caissesOuvrables.length > 0
    ? "-- Choisir une caisse --"
    : "Aucune caisse disponible à ouvrir";
  dom.selectCaisse.append(optionVide);

  for (const caisse of caissesOuvrables) {
    const opt = document.createElement("option");
    opt.value = String(caisse.id);
    opt.textContent = `#${caisse.id} - ${caisse.nom}`;
    dom.selectCaisse.append(opt);
  }

  if (valeurCourante && caissesOuvrables.some(c => String(c.id) === valeurCourante)) {
    dom.selectCaisse.value = valeurCourante;
  }
}

function traiterScanCaisse() {
  const code = dom.inputScan?.value.trim() ?? "";
  if (!code) return;

  const trouvee = caissesOuvrables.find(
    c => String(c.codeBarre ?? "").trim().toLowerCase() === code.toLowerCase()
  );

  if (!trouvee) {
    afficherErreur(`Aucune caisse disponible trouvée pour le code "${code}".`);
    return;
  }

  afficherErreur("");
  if (dom.selectCaisse) {
    dom.selectCaisse.value = String(trouvee.id);
  }
  if (dom.inputScan) {
    dom.inputScan.value = "";
  }
}

// =============================================================================
// 5. Grille Tabulator & billetages
// =============================================================================
const colonnesBilletage = [
  { title: "Devise", field: "devise", width: 90 },
  {
    title: "Valeur",
    field: "valeurFaciale",
    hozAlign: "right",
    formatter: cell => vm.formaterMontant(cell.getValue(), cell.getRow().getData().devise)
  },
  { title: "Qté", field: "quantite", width: 80, hozAlign: "right" },
  {
    title: "Sous-total",
    field: "sousTotal",
    hozAlign: "right",
    formatter: cell => {
      const row = cell.getRow().getData();
      const total = Number(cell.getValue() ?? (Number(row.valeurFaciale ?? 0) * Number(row.quantite ?? 0)));
      return vm.formaterMontant(total, row.devise);
    }
  }
];

function initialiserTableBilletageOuverture() {
  const el = document.getElementById("table-billetage-ouverture");
  if (!el) return;

  tableBilletageOuverture = new Tabulator(el, {
    data: [],
    layout: "fitColumns",
    placeholder: "Sélectionne une ouverture pour voir son billetage",
    columns: colonnesBilletage
  });
}

function formaterTotalBilletages(billetages = []) {
  if (!Array.isArray(billetages) || billetages.length === 0) {
    return vm.formaterMontant(0);
  }

  const parDevise = new Map();
  for (const b of billetages) {
    const devise = b.devise || vm.deviseCaisse;
    const sousTotal = Number(b.valeurFaciale ?? 0) * Number(b.quantite ?? 0);
    parDevise.set(devise, (parDevise.get(devise) ?? 0) + sousTotal);
  }

  return Array.from(parDevise.entries())
    .map(([devise, montant]) => vm.formaterMontant(montant, devise))
    .join(" | ");
}

function mettreAJourFiltreCaissesOuvertures() {
  const valeursCaisses = {};
  for (const c of caissesActives) {
    const libelle = `#${c.id} - ${c.nom}`;
    valeursCaisses[libelle] = libelle;
  }

  tableOuvertures?.updateColumnDefinition("caisseLibelle", {
    headerFilter: "list",
    headerFilterParams: { values: valeursCaisses, clearable: true }
  });
}

function initialiserTableOuvertures() {
  if (!dom.tableOuvertures) return;

  tableOuvertures = new Tabulator(dom.tableOuvertures, {
    data: [],
    layout: "fitColumns",
    placeholder: "Aucune ouverture enregistrée",
    columns: [
      { title: "ID", field: "id", width: 80, hozAlign: "right", headerFilter: "input" },
      {
        title: "Caisse",
        field: "caisseLibelle",
        headerFilter: "list",
        headerFilterParams: { values: {}, clearable: true }
      },
      {
        title: "Date ouverture",
        field: "dateOuverture",
        formatter: cell => {
          const val = cell.getValue();
          if (!val) return "-";
          const d = new Date(val);
          return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString(LOCALE_DATE_FR);
        }
      },
      {
        title: "Fond initial",
        field: "fondInitialTexte",
        hozAlign: "right",
        headerFilter: "input",
        mutator: (_value, data) => formaterTotalBilletages(data.billetages)
      },
      {
        title: "État",
        field: "etatLibelle",
        width: 120,
        hozAlign: "center",
        headerFilter: "list",
        headerFilterParams: {
          values: { "Ouverte": "Ouverte", "Clôturée": "Clôturée" },
          clearable: true
        }
      },
      {
        title: "Session",
        headerSort: false,
        width: 140,
        hozAlign: "center",
        formatter: cell => {
          const row = cell.getRow().getData();
          if (!row.estOuverte) return "-";
          return '<button type="button" class="btn btn-secondary">Utiliser</button>';
        },
        cellClick: (_e, cell) => {
          const row = cell.getRow().getData();
          if (!row.estOuverte) return;
          sauvegarderSessionCaisse({
            caisseId: row.caisseId,
            nomCaisse: trouverNomCaisse(row.caisseId),
            ouvertureId: row.id,
            dateOuverture: row.dateOuverture
          });
        }
      }
    ]
  });

  tableOuvertures.on("rowClick", (_e, row) => {
    tableBilletageOuverture?.replaceData(row.getData().billetages ?? []);
  });
}

function rafraichirTableOuvertures(ouvertures = []) {
  if (!tableOuvertures) return;

  const lignes = (ouvertures ?? []).map(o => {
    const estOuverte = Boolean(o.estOuverte);
    return {
      id: o.id,
      caisseId: o.caisseId,
      caisseLibelle: `#${o.caisseId} - ${trouverNomCaisse(o.caisseId)}`,
      dateOuverture: o.dateOuverture,
      estOuverte,
      etatLibelle: estOuverte ? "Ouverte" : "Clôturée",
      billetages: o.billetages ?? [],
      fondInitialTexte: formaterTotalBilletages(o.billetages)
    };
  });

  tableOuvertures.replaceData(lignes);
}

// =============================================================================
// 6. Chargement & ouverture caisse
// =============================================================================
async function chargerDonnees() {
  afficherErreur("");

  try {
    const caisses = await vm.chargerCaisses();
    caissesActives = (caisses ?? []).filter(c => c.estActive !== false);
  } catch {
    caissesActives = [];
    afficherErreur("Impossible de charger les caisses (vérifie l'API ou la base).");
  }

  try {
    const ouvertures = await vm.chargerOuvertures();
    caissesOuvrables = calculerCaissesOuvrables(ouvertures);
    rafraichirTableOuvertures(ouvertures);
  } catch {
    caissesOuvrables = [...caissesActives];
    rafraichirTableOuvertures([]);
  }

  peuplerListeCaisses();
  mettreAJourFiltreCaissesOuvertures();
}

function reinitialiserFormulaire() {
  afficherErreur("");
  dom.form?.reset();
  if (dom.selectCaisse) dom.selectCaisse.value = "";
  composantBilletage?.reinitialiser();
}

async function soumettreOuverture(event) {
  event.preventDefault();
  afficherErreur("");

  const caisseId = Number(dom.selectCaisse?.value);
  if (!Number.isInteger(caisseId) || caisseId <= 0) {
    afficherErreur("Sélectionne une caisse avant d'ouvrir.");
    dom.selectCaisse?.focus();
    return;
  }

  const billetages = composantBilletage ? composantBilletage.getBilletages() : [];
  const payload = new OuvertureCaisseCreateModel({
    caisseId,
    billetages
  });

  if (dom.btnOuvrir) dom.btnOuvrir.disabled = true;

  try {
    const ouverture = await vm.ouvrirCaisse(payload);
    sauvegarderSessionCaisse({
      caisseId: ouverture.caisseId ?? caisseId,
      nomCaisse: trouverNomCaisse(ouverture.caisseId ?? caisseId),
      ouvertureId: ouverture.id ?? null,
      dateOuverture: ouverture.dateOuverture ?? new Date().toISOString()
    });

    reinitialiserFormulaire();
    await chargerDonnees();
  } catch (err) {
    afficherErreur(err?.message ? `Erreur lors de l'ouverture : ${err.message}` : "Impossible d'ouvrir la caisse.");
  } finally {
    if (dom.btnOuvrir) dom.btnOuvrir.disabled = false;
  }
}

// =============================================================================
// 7. Initialisation & événements
// =============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  initialiserTableOuvertures();
  initialiserTableBilletageOuverture();

  try {
    composantBilletage = await creerComposantBilletage(SELECTEUR_ZONE_BILLETAGE);
  } catch (err) {
    afficherErreur(err?.message ?? "Erreur d'initialisation du composant billetage.");
  }

  dom.inputScan?.addEventListener("change", traiterScanCaisse);
  dom.inputScan?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      traiterScanCaisse();
    }
  });

  dom.btnReinitialiser?.addEventListener("click", reinitialiserFormulaire);
  dom.btnClearCaisse?.addEventListener("click", effacerSessionCaisse);
  dom.form?.addEventListener("submit", event => {
    void soumettreOuverture(event);
  });

  await chargerDonnees();
});
