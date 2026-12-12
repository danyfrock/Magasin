import { createGestionCaisseVM } from "../viewModel/gestionCaisseVM.js";
import { creerComposantBilletage } from "../composantBilletage.js";
import { CLE_SESSION_CAISSE } from "../constants.js";

const vm = createGestionCaisseVM();
const SELECTEUR_ZONE_BILLETAGE = "#zone-composant-billetage";
const SELECTEUR_TABLE_CLOTURES = "#table-clotures";

const dom = {
  form: document.getElementById("form-cloture-caisse"),
  selectOuverture: document.getElementById("select-ouverture-cloture"),
  inputCommentaire: document.getElementById("input-commentaire-cloture"),
  zoneAnalyse: document.getElementById("zone-analyse-cloture"),
  btnReinitialiser: document.getElementById("btn-reinitialiser-cloture"),
  btnCalculer: document.getElementById("btn-calculer-analyse"),
  btnValider: document.getElementById("btn-valider-cloture"),
  messageErreur: document.getElementById("message-erreur-cloture")
};

let composantBilletage = null;
let tableClotures = null;
let ouverturesActives = [];
let caissesActives = [];
let analyseCourante = null;

function afficherErreur(texte = "") {
  if (!dom.messageErreur) return;
  dom.messageErreur.textContent = texte;
}

function setValidationActive(actif) {
  if (!dom.btnValider) return;
  dom.btnValider.disabled = !actif;
}

function invaliderAnalyse() {
  analyseCourante = null;
  afficherAnalyse(null);
  setValidationActive(false);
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

function trouverNomCaisse(caisseId) {
  const caisse = caissesActives.find(c => Number(c.id) === Number(caisseId));
  return caisse?.nom ?? `Caisse #${caisseId}`;
}

function afficherAnalyse(analyse) {
  if (!dom.zoneAnalyse) return;
  dom.zoneAnalyse.replaceChildren();

  if (!analyse) return;

  const lignes = [
    `Ventes : ${analyse.nombreVentes ?? 0}`,
    `Total reçu : ${vm.formaterMontant(analyse.totalRecu ?? 0)}`,
    `Total vendu : ${vm.formaterMontant(analyse.totalVendu ?? 0)}`,
    `Total rendu : ${vm.formaterMontant(analyse.totalRendu ?? 0)}`,
    `Écart : ${vm.formaterMontant(analyse.ecart ?? 0)}`
  ];

  const p = document.createElement("p");
  p.textContent = lignes.join(" | ");
  dom.zoneAnalyse.append(p);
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

function initialiserTableClotures() {
  const el = document.querySelector(SELECTEUR_TABLE_CLOTURES);
  if (!el) return;

  tableClotures = new Tabulator(el, {
    data: [],
    layout: "fitColumns",
    placeholder: "Aucune clôture enregistrée",
    columns: [
      { title: "ID", field: "id", width: 80, hozAlign: "right" },
      { title: "Ouverture", field: "ouvertureCaisseId", width: 110, hozAlign: "right" },
      { title: "Caisse", field: "caisseId", width: 100, hozAlign: "right" },
      {
        title: "Date clôture",
        field: "dateCloture",
        formatter: cell => {
          const val = cell.getValue();
          if (!val) return "-";
          const d = new Date(val);
          return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString("fr-FR");
        }
      },
      { title: "Commentaire", field: "commentaire" }
    ]
  });
}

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
    const toutesOuvertures = await vm.chargerOuvertures();
    ouverturesActives = (toutesOuvertures ?? []).filter(o => o.estOuverte !== false);
  } catch {
    ouverturesActives = [];
    afficherErreur("Impossible de charger les ouvertures.");
  }

  peuplerOuvertures();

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

function effacerSessionCaisseSiCorrespond(caisseId) {
  const sessionCaisseId = lireCaisseSessionId();
  if (sessionCaisseId == null || Number(caisseId) !== sessionCaisseId) return;

  sessionStorage.removeItem(CLE_SESSION_CAISSE);
  document.dispatchEvent(new CustomEvent("session-caisse:change", { detail: null }));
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

document.addEventListener("DOMContentLoaded", async () => {
  initialiserTableClotures();
  setValidationActive(false);

  try {
    composantBilletage = await creerComposantBilletage(SELECTEUR_ZONE_BILLETAGE);
  } catch (err) {
    afficherErreur(err?.message ?? "Erreur d'initialisation du composant billetage.");
  }

  dom.selectOuverture?.addEventListener("change", invaliderAnalyse);
  dom.inputCommentaire?.addEventListener("input", invaliderAnalyse);
  document.querySelector(SELECTEUR_ZONE_BILLETAGE)?.addEventListener("click", event => {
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
