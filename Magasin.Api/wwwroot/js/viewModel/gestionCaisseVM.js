import { CaisseModel } from "../model/caisseModel.js";
import { OuvertureCaisseModel } from "../model/ouvertureCaisseModel.js";
import { AnalyseClotureModel } from "../model/analyseClotureModel.js";
import { ClotureCaisseModel } from "../model/clotureCaisseModel.js";
import { BilletageCreateModel } from "../model/billetageCreateModel.js";
import { formaterMontantDevise } from "../formatage.js";
import { DEVISE_PAR_DEFAUT } from "../constants.js";


function creerSessionVide() {
  return {
    ouverture: null,
    billetages: [],
    analyse: null
  };
}

export function createGestionCaisseVM(requestJson = async (url, options) => {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
    ...options
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
}) {
  let deviseCaisse = DEVISE_PAR_DEFAUT;
  let caisses = [];
  let ouvertures = [];
  let clotures = [];
  let analyses = [];
  let session = creerSessionVide();
  let caisseSession = null;

  function normaliserBilletages(billetages = []) {
    return (billetages ?? []).map(b =>
      b instanceof BilletageCreateModel ? b.toDto() : new BilletageCreateModel(b).toDto()
    );
  }

  function formaterMontant(montant, devise = deviseCaisse) {
    return formaterMontantDevise(montant, devise);
  }

  // --- Caisses ---
  async function chargerCaisses() {
    const data = await requestJson("/api/caisse");
    caisses = (data ?? []).map(CaisseModel.fromDto);
    return caisses;
  }

async function creerCaisse(createModel) {
  const dto = typeof createModel.toDto === "function" ? createModel.toDto() : createModel;
  const data = await requestJson("/api/caisse/ajouter", {
    method: "POST",
    body: JSON.stringify(dto)
  });
  const caisse = CaisseModel.fromDto(data);
  caisses = [...caisses.filter(c => c.id !== caisse.id), caisse];
  return caisse;
}
  
  async function modifierCaisse(payload) {
    const data = await requestJson("/api/caisse/modifier", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    const caisse = CaisseModel.fromDto(data);
    caisses = caisses.map(c => (c.id === caisse.id ? caisse : c));
    return caisse;
  }

  
  async function desactiverCaisse(caisseId) {
    const data = await requestJson(`/api/caisse/${caisseId}/desactiver`, {
      method: "PATCH"
    });
    const caisse = CaisseModel.fromDto(data);
    caisses = caisses.map(c => (c.id === caisse.id ? caisse : c));
    return caisse;
  }

  // --- Ouvertures & billetages ---
  async function chargerOuvertures() {
    const data = await requestJson("/api/caisse/ouvertures");
    ouvertures = (data ?? []).map(OuvertureCaisseModel.fromDto);
    return ouvertures;
  }

async function chargerOuvertureActive(caisseId) {
  try {
    const data = await requestJson(`/api/caisse/${caisseId}/ouverture-active`);
    session.ouverture = data ? OuvertureCaisseModel.fromDto(data) : null;
    return session.ouverture;
  }
  catch (e) {
    if (e.message === "HTTP 404") return null;
    throw e;
  }
}

  async function ouvrirCaisse(createModel) {
    const dto = typeof createModel.toDto === "function" ? createModel.toDto() : createModel;
    const data = await requestJson("/api/caisse/ouvertures", {
      method: "POST",
      body: JSON.stringify(dto)
    });
    const ouverture = OuvertureCaisseModel.fromDto(data);
    session = {
      ouverture,
      billetages: [],
      analyse: null
    };
    ouvertures = [ouverture, ...ouvertures.filter(o => o.id !== ouverture.id)];
    return ouverture;
  }

  async function ajouterBilletages(ouvertureCaisseId, billetages) {
    const billetagesDto = normaliserBilletages(billetages);
    const data = await requestJson(`/api/caisse/ouvertures/${ouvertureCaisseId}/billetages/entree`, {
      method: "POST",
      body: JSON.stringify(billetagesDto)
    });
    session.ouverture = OuvertureCaisseModel.fromDto(data);
    session.billetages = billetagesDto;
    return session.ouverture;
  }

  async function retirerBilletages(ouvertureCaisseId, billetages) {
    const billetagesDto = normaliserBilletages(billetages);
    const data = await requestJson(`/api/caisse/ouvertures/${ouvertureCaisseId}/billetages/sortie`, {
      method: "POST",
      body: JSON.stringify(billetagesDto)
    });
    session.ouverture = OuvertureCaisseModel.fromDto(data);
    session.billetages = billetagesDto;
    return session.ouverture;
  }

  // --- Clôtures & analyses ---
  async function calculerAnalyse(clotureCreateModel) {
    const dto = typeof clotureCreateModel.toDto === "function"
      ? clotureCreateModel.toDto()
      : clotureCreateModel;
    const data = await requestJson("/api/caisse/analyses/calculer", {
      method: "POST",
      body: JSON.stringify(dto)
    });
    session.billetages = dto.billetages ?? [];
    session.analyse = null;
    session.analyse = AnalyseClotureModel.fromDto(data);
    return session.analyse;
  }

  async function validerEtCloturer(analyseCreateModel) {
    const dto = typeof analyseCreateModel.toDto === "function"
      ? analyseCreateModel.toDto()
      : analyseCreateModel;
    const data = await requestJson("/api/caisse/analyses/valider-et-cloturer", {
      method: "POST",
      body: JSON.stringify(dto)
    });
    const cloture = ClotureCaisseModel.fromDto(data);
    clotures = [cloture, ...clotures.filter(c => c.id !== cloture.id)];
    session = creerSessionVide();
    return cloture;
  }

  // --- Historique ---
  async function chargerClotures() {
    const data = await requestJson("/api/caisse/clotures");
    clotures = (data ?? []).map(ClotureCaisseModel.fromDto);
    return clotures;
  }

  async function chargerDernieresAnalyses() {
    const data = await requestJson("/api/caisse/analyses/dernieres");
    analyses = (data ?? []).map(AnalyseClotureModel.fromDto);
    return analyses;
  }

  async function chargerAnalysesParCaisse(caisseId) {
    const data = await requestJson(`/api/caisse/${caisseId}/analyses`);
    analyses = (data ?? []).map(AnalyseClotureModel.fromDto);
    return analyses;
  }

  async function chargerDerniereCloture(caisseId) {
    const data = await requestJson(`/api/caisse/${caisseId}/cloture-derniere`);
    return data ? ClotureCaisseModel.fromDto(data) : null;
  }

  function construireEtiquettes(donneesCaisses) {
  return (donneesCaisses ?? [])
    .filter(c => c && c.estActive !== false)
    .map(c => ({
      nom: c.nom,
      codeBarre: c.codeBarre ?? "",
      scannableCodebarre: c.scannableCodebarre ?? ""
    }));
}


  return {
    get deviseCaisse() { return deviseCaisse; },
    set deviseCaisse(v) { if (v) deviseCaisse = v; },
    get caisses() { return caisses; },
    get ouvertures() { return ouvertures; },
    get clotures() { return clotures; },
    get analyses() { return analyses; },
    get session() { return session; },
    get ouvertureActive() { return session.ouverture; },
    get analyseCourante() { return session.analyse; },
    get caisseSession() { return caisseSession; },
    formaterMontant,
    chargerCaisses,
    creerCaisse,
    modifierCaisse,
    desactiverCaisse,
    chargerOuvertures,
    chargerOuvertureActive,
    ouvrirCaisse,
    ajouterBilletages,
    retirerBilletages,
    calculerAnalyse,
    validerEtCloturer,
    chargerClotures,
    chargerDernieresAnalyses,
    chargerAnalysesParCaisse,
    chargerDerniereCloture,
    construireEtiquettes
  };
}
