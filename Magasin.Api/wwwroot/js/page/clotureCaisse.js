/**
 * =============================================================================
 * CLÔTURE CAISSE PAGE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & sélecteurs DOM
 * 3. État interne
 * 4. Session caisse & sélection ouverture
 * 5. Grille Tabulator, billetages & affichage analyse
 * 6. Chargement, analyse & clôture
 * 7. Initialisation & événements
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createGestionCaisseVM } from "../viewModel/gestionCaisseVM.js";
import { creerComposantBilletage } from "../composantBilletage.js";
import { CLE_SESSION_CAISSE } from "../constants.js";

// =============================================================================
// 2. Constantes & sélecteurs DOM
// =============================================================================
const SELECTEUR_ZONE_BILLETAGE = "#zone-composant-billetage";
const SELECTEUR_TABLE_CLOTURES = "#table-clotures";
const EVENEMENT_SESSION_CAISSE_CHANGE = "session-caisse:change";
const LOCALE_DATE_FR = "fr-FR";

const dom = {
  form:             document.getElementById("form-cloture-caisse"),
  selectOuverture:  document.getElementById("select-ouverture-cloture"),
  inputCommentaire: document.getElementById("input-commentaire-cloture"),
  zoneAnalyse:      document.getElementById("zone-analyse-cloture"),
  btnReinitialiser: document.getElementById("btn-reinitialiser-cloture"),
  btnCalculer:      document.getElementById("btn-calculer-analyse"),
  btnValider:       document.getElementById("btn-valider-cloture"),
  messageErreur:    document.getElementById("message-erreur-cloture"),
  tableClotures:    document.querySelector(SELECTEUR_TABLE_CLOTURES),
  zoneBilletage:    document.querySelector(SELECTEUR_ZONE_BILLETAGE),
};

// =============================================================================
// 3. État interne
// =============================================================================
const vm = createGestionCaisseVM();
let composantBilletage = null;
let tableClotures = null;
let tableBilletageOuverture = null;
let tableBilletageFermeture = null;
let toutesOuvertures = [];
let ouverturesActives = [];
let caissesActives = [];
let analyseCourante = null;

// =============================================================================
// 4. Session caisse & sélection ouverture
// =============================================================================
function afficherErreur(texte = "") {
  if (!dom.messageErreur) return;
  dom.messageErreur.textContent = texte;
}

function lireCaisseSessionId() {
  try {
    const brut = sessionStorage.getItem(CLE_SESSION_CAISSE);
    if (!brut) return null;

    const data = JSON.parse(brut);
    const id = data?.caisseId ?? data?.id ?? null;
    return id != null ? Number(id) : null;
  } catch {
    return null;
  }
}

function effacerSessionCaisseSiCorrespond(caisseId) {
  const sessionCaisseId = lireCaisseSessionId();
  if (sessionCaisseId == null || Number(caisseId) !== sessionCaisseId) return;

  sessionStorage.removeItem(CLE_SESSION_CAISSE);
  document.dispatchEvent(new CustomEvent(EVENEMENT_SESSION_CAISSE_CHANGE, { detail: null }));
}

function trouverNomCaisse(caisseId) {
  const caisse = caissesActives.find(c => Number(c.id) === Number(caisseId));
  return caisse?.nom ?? `Caisse #${caisseId}`;
}

function peuplerOuvertures() {
  if (!dom.selectOuverture) return;

  const sessionCaisseId = lireCaisseSessionId();
  const valeurCourante = dom.selectOuverture.value;
  dom.selectOuverture.replaceChildren();

  const optVide = document.createElement("option");
  optVide.value = "";
  optVide.textContent = ouverturesActives.length > 0
    ? "-- Choisir une ouverture --"
    : "Aucune ouverture active";
  dom.selectOuverture.append(optVide);

  let selectionAuto = "";

  for (const o of ouverturesActives) {
    const opt = document.createElement("option");
    opt.value = String(o.id);
    opt.textContent = `${trouverNomCaisse(o.caisseId)}— Caisse #${o.caisseId} — Ouverture #${o.id}`;
    dom.selectOuverture.append(opt);

    if (sessionCaisseId != null && Number(o.caisseId) === sessionCaisseId && !selectionAuto) {
      selectionAuto = String(o.id);
    }
  }

  if (valeurCourante && ouverturesActives.some(o => String(o.id) === valeurCourante)) {
    dom.selectOuverture.value = valeurCourante;
  } else if (selectionAuto) {
    dom.selectOuverture.value = selectionAuto;
  }
}

// =============================================================================
// 5. Grille Tabulator, billetages & affichage analyse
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

function initialiserTablesDetailBilletage() {
  const elOuverture = document.getElementById("table-billetage-ouverture");
  const elFermeture = document.getElementById("table-billetage-fermeture");

  if (elOuverture) {
    tableBilletageOuverture = new Tabulator(elOuverture, {
      data: [],
      layout: "fitColumns",
      placeholder: "Aucun billetage d'ouverture",
      columns: colonnesBilletage
    });
  }

  if (elFermeture) {
    tableBilletageFermeture = new Tabulator(elFermeture, {
      data: [],
      layout: "fitColumns",
      placeholder: "Aucun billetage de clôture",
      columns: colonnesBilletage
    });
  }
}

function afficherBilletagesCloture(cloture) {
  if (!cloture) return;
  const ouverture = toutesOuvertures.find(o => Number(o.id) === Number(cloture.ouvertureCaisseId));
  tableBilletageOuverture?.replaceData(ouverture?.billetages ?? []);
  tableBilletageFermeture?.replaceData(cloture.billetages ?? []);
}

function setValidationActive(actif) {
  if (!dom.btnValider) return;
  dom.btnValider.disabled = !actif;
}

function afficherAnalyse(analyse) {
  if (!dom.zoneAnalyse) return;
  dom.zoneAnalyse.replaceChildren();

  if (!analyse) return;

  // Résumé des ventes
  const resume = document.createElement("div");
  resume.className = "cloture-resume";

  const indicateurs = [
    ["Ventes", analyse.nombreVentes ?? 0],
    ["Total reçu", vm.formaterMontant(analyse.totalRecu ?? 0)],
    ["Total vendu", vm.formaterMontant(analyse.totalVendu ?? 0)],
    ["Total rendu", vm.formaterMontant(analyse.totalRendu ?? 0)],
    ["Écart global", vm.formaterMontant(analyse.ecart ?? 0)]
  ];

  for (const [libelle, valeur] of indicateurs) {
    const carte = document.createElement("div");
    carte.className = "cloture-indicateur";

    const titre = document.createElement("span");
    titre.textContent = libelle;

    const montant = document.createElement("strong");
    montant.textContent = valeur;

    carte.append(titre, montant);
    resume.append(carte);
  }

  dom.zoneAnalyse.append(resume);

  // Détail physique par devise
  const details = analyse.detailsDevise ?? [];

  if (details.length === 0) return;

  const wrapper = document.createElement("div");
  wrapper.className = "cloture-table-wrapper";

  const table = document.createElement("table");
  table.className = "cloture-table";

  const thead = document.createElement("thead");
  const ligneEntete = document.createElement("tr");

  const enteteIndicateur = document.createElement("th");
  enteteIndicateur.textContent = "Détail";
  ligneEntete.append(enteteIndicateur);

  for (const detail of details) {
    const th = document.createElement("th");
    th.textContent = detail.devise;
    ligneEntete.append(th);
  }

  thead.append(ligneEntete);
  table.append(thead);

  const lignes = [
    ["Fond à l'ouverture", "sommeAlOuverture"],
    ["Ventes espèces", "ventesEspeces"],
    ["Rendus espèces", "rendusEspeces"],
    ["Montant attendu", "attendu"],
    ["Comptage réel", "compte"],
    ["Écart", "ecart"]
  ];

  const tbody = document.createElement("tbody");

  for (const [libelle, propriete] of lignes) {
    const tr = document.createElement("tr");

    const th = document.createElement("th");
    th.textContent = libelle;
    tr.append(th);

    for (const detail of details) {
      const td = document.createElement("td");
      td.textContent = vm.formaterMontant(
        detail[propriete] ?? 0,
        detail.devise
      );

      if (propriete === "ecart") {
        td.className = Number(detail.ecart) === 0
          ? "cloture-ecart-ok"
          : "cloture-ecart-ko";
      }

      tr.append(td);
    }

    tbody.append(tr);
  }

  table.append(tbody);
  wrapper.append(table);
  dom.zoneAnalyse.append(wrapper);
}

function invaliderAnalyse() {
  analyseCourante = null;
  afficherAnalyse(null);
  setValidationActive(false);
}

function formaterDuree(dateOuverture, dateCloture) {
  if (!dateOuverture || !dateCloture) return "-";
  const debut = new Date(dateOuverture).getTime();
  const fin = new Date(dateCloture).getTime();
  if (Number.isNaN(debut) || Number.isNaN(fin) || fin < debut) return "-";

  const totalMinutes = Math.floor((fin - debut) / 60000);
  const heures = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return heures > 0 ? `${heures}h ${String(minutes).padStart(2, "0")}m` : `${minutes}m`;
}

function formaterTotalCloture(billetages = []) {
  if (!Array.isArray(billetages) || billetages.length === 0) return "-";

  const totauxParDevise = new Map();
  for (const b of billetages) {
    const devise = b.devise || vm.deviseCaisse;
    const sousTotal = Number(b.sousTotal ?? (Number(b.valeurFaciale ?? 0) * Number(b.quantite ?? 0)));
    totauxParDevise.set(devise, (totauxParDevise.get(devise) ?? 0) + sousTotal);
  }

  return [...totauxParDevise.entries()]
    .map(([devise, montant]) => vm.formaterMontant(montant, devise))
    .join(" / ");
}

function mettreAJourFiltreCaissesClotures() {
  const valeursCaisses = {};
  for (const c of caissesActives) {
    valeursCaisses[String(c.id)] = c.nom;
  }

  tableClotures?.updateColumnDefinition("caisseId", {
    headerFilter: "list",
    headerFilterParams: { values: valeursCaisses, clearable: true }
  });
}

function initialiserTableClotures() {
  if (!dom.tableClotures) return;

  tableClotures = new Tabulator(dom.tableClotures, {
    data: [],
    layout: "fitColumns",
    placeholder: "Aucune clôture enregistrée",
    columns: [
      { title: "ID", field: "id", width: 70, hozAlign: "right", headerFilter: "input" },
      {
        title: "Caisse",
        field: "caisseId",
        headerFilter: "list",
        headerFilterParams: { values: {}, clearable: true },
        formatter: cell => trouverNomCaisse(cell.getValue())
      },
      {
        title: "Date clôture",
        field: "dateCloture",
        formatter: cell => {
          const val = cell.getValue();
          if (!val) return "-";
          const d = new Date(val);
          return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString(LOCALE_DATE_FR);
        }
      },
      {
        title: "Durée",
        field: "dateOuverture",
        width: 110,
        formatter: cell => {
          const row = cell.getRow().getData();
          return formaterDuree(row.dateOuverture, row.dateCloture);
        }
      },
      {
        title: "Total clôture",
        field: "billetages",
        hozAlign: "right",
        formatter: cell => formaterTotalCloture(cell.getValue())
      },
      { title: "Commentaire", field: "commentaire", headerFilter: "input" }
    ]
  });

  tableClotures.on("rowClick", (_e, row) => {
    afficherBilletagesCloture(row.getData());
  });
}

// =============================================================================
// 6. Chargement, analyse & clôture
// =============================================================================
async function chargerDonnees() {
  afficherErreur("");

  try {
    const caisses = await vm.chargerCaisses();
    caissesActives = (caisses ?? []).filter(c => c.estActive !== false);
  } catch {
    caissesActives = [];
    afficherErreur("Impossible de charger les caisses.");
  }

  try {
    toutesOuvertures = await vm.chargerOuvertures();
    ouverturesActives = (toutesOuvertures ?? []).filter(o => o.estOuverte !== false);
  } catch {
    toutesOuvertures = [];
    ouverturesActives = [];
    afficherErreur("Impossible de charger les ouvertures.");
  }

  peuplerOuvertures();
  mettreAJourFiltreCaissesClotures();

  try {
    const clotures = await vm.chargerClotures();
    tableClotures?.replaceData(clotures ?? []);
  } catch {
    tableClotures?.replaceData([]);
  }
}

function construirePayloadCloture() {
  const ouvertureCaisseId = Number(dom.selectOuverture?.value);
  if (!Number.isInteger(ouvertureCaisseId) || ouvertureCaisseId <= 0) {
    afficherErreur("Sélectionne une ouverture avant de continuer.");
    dom.selectOuverture?.focus();
    return null;
  }

  const billetages = (composantBilletage?.getBilletages() ?? []).map(b =>
    typeof b.toDto === "function" ? b.toDto() : b
  );

  return {
    ouvertureCaisseId,
    commentaire: dom.inputCommentaire?.value.trim() || null,
    billetages
  };
}

async function calculerAnalyseSurPage() {
  afficherErreur("");
  const payload = construirePayloadCloture();
  if (!payload) return;

  if (dom.btnCalculer) dom.btnCalculer.disabled = true;

  try {
    analyseCourante = await vm.calculerAnalyse(payload);
    afficherAnalyse(analyseCourante);
    setValidationActive(true);
  } catch (err) {
    invaliderAnalyse();
    afficherErreur(err?.message ? `Erreur d'analyse : ${err.message}` : "Impossible de calculer l'analyse.");
  } finally {
    if (dom.btnCalculer) dom.btnCalculer.disabled = false;
  }
}

async function validerEtCloturerSurPage(event) {
  event.preventDefault();
  afficherErreur("");

  if (!analyseCourante) {
    afficherErreur("Calcule d'abord l'analyse avant de clôturer.");
    return;
  }

  const payload = construirePayloadCloture();
  if (!payload) return;

  const cloturePayload = {
    ...payload,
    ...analyseCourante,
    commentaire: payload.commentaire
  };

  setValidationActive(false);

  try {
    const ouvertureCloturee = ouverturesActives.find(
      o => Number(o.id) === Number(payload.ouvertureCaisseId)
    );

    await vm.validerEtCloturer(cloturePayload);

    if (ouvertureCloturee?.caisseId != null) {
      effacerSessionCaisseSiCorrespond(ouvertureCloturee.caisseId);
    }

    invaliderAnalyse();
    dom.form?.reset();
    composantBilletage?.reinitialiser();
    await chargerDonnees();
  } catch (err) {
    afficherErreur(err?.message ? `Erreur de clôture : ${err.message}` : "Impossible de clôturer la caisse.");
    setValidationActive(true);
  }
}

function reinitialiserPage() {
  afficherErreur("");
  invaliderAnalyse();
  dom.form?.reset();
  if (dom.selectOuverture) dom.selectOuverture.value = "";
  composantBilletage?.reinitialiser();
  peuplerOuvertures();
}

// =============================================================================
// 7. Initialisation & événements
// =============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  initialiserTableClotures();
  initialiserTablesDetailBilletage();
  setValidationActive(false);

  try {
    composantBilletage = await creerComposantBilletage(SELECTEUR_ZONE_BILLETAGE);
  } catch (err) {
    afficherErreur(err?.message ?? "Erreur d'initialisation du composant billetage.");
  }

  dom.selectOuverture?.addEventListener("change", invaliderAnalyse);
  dom.inputCommentaire?.addEventListener("input", invaliderAnalyse);
  dom.zoneBilletage?.addEventListener("click", event => {
    if (event.target.closest("button")) {
      invaliderAnalyse();
    }
  });

  dom.btnCalculer?.addEventListener("click", () => {
    void calculerAnalyseSurPage();
  });

  dom.btnReinitialiser?.addEventListener("click", reinitialiserPage);

  dom.form?.addEventListener("submit", event => {
    void validerEtCloturerSurPage(event);
  });

  await chargerDonnees();
});
