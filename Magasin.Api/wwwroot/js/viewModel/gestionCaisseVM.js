/**
 * =============================================================================
 * GESTION CAISSE VIEW MODEL
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & URLs API
 * 3. Helpers purs (session & payloads)
 * 4. Factory createGestionCaisseVM
 *    4.1 État interne
 *    4.2 Helpers internes
 *    4.3 Caisses
 *    4.4 Ouvertures & billetages
 *    4.5 Clôtures & analyses
 *    4.6 Historique & étiquettes
 *    4.7 API publique (return)
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { CaisseModel } from "../model/caisseModel.js";
import { OuvertureCaisseModel } from "../model/ouvertureCaisseModel.js";
import { AnalyseClotureModel } from "../model/analyseClotureModel.js";
import { ClotureCaisseModel } from "../model/clotureCaisseModel.js";
import { BilletageCreateModel } from "../model/billetageCreateModel.js";
import { formaterMontantDevise } from "../formatage.js";
import { DEVISE_PAR_DEFAUT } from "../constants.js";
import { apiCall, HTTP_METHODES, HTTP_STATUTS } from "../httpClient.js";

// =============================================================================
// 2. Constantes & URLs API
// =============================================================================
const URLS = {
  CAISSES:                     "/api/caisse",
  CAISSE_AJOUTER:              "/api/caisse/ajouter",
  CAISSE_MODIFIER:             "/api/caisse/modifier",
  CAISSE_DESACTIVER:           (caisseId) => `/api/caisse/${caisseId}/desactiver`,
  OUVERTURES:                  "/api/caisse/ouvertures",
  OUVERTURE_ACTIVE:            (caisseId) => `/api/caisse/${caisseId}/ouverture-active`,
  BILLETAGES_ENTREE:           (ouvertureCaisseId) => `/api/caisse/ouvertures/${ouvertureCaisseId}/billetages/entree`,
  BILLETAGES_SORTIE:           (ouvertureCaisseId) => `/api/caisse/ouvertures/${ouvertureCaisseId}/billetages/sortie`,
  ANALYSE_CALCULER:            "/api/caisse/analyses/calculer",
  ANALYSE_VALIDER_ET_CLOTURER: "/api/caisse/analyses/valider-et-cloturer",
  CLOTURES:                    "/api/caisse/clotures",
  ANALYSES_DERNIERES:          "/api/caisse/analyses/dernieres",
  ANALYSES_PAR_CAISSE:         (caisseId) => `/api/caisse/${caisseId}/analyses`,
  CLOTURE_DERNIERE:            (caisseId) => `/api/caisse/${caisseId}/cloture-derniere`,
};

// =============================================================================
// 3. Helpers purs (session & payloads)
// =============================================================================
function creerSessionVide() {
  return {
    ouverture: null,
    billetages: [],
    analyse: null
  };
}

function versDto(source) {
  return source && typeof source.toDto === "function" ? source.toDto() : source;
}

// =============================================================================
// 4. Factory createGestionCaisseVM
// =============================================================================
export function createGestionCaisseVM(requestJson = apiCall) {

  // -------------------------------------------------------------------------
  // 4.1 État interne
  // -------------------------------------------------------------------------
  let deviseCaisse = DEVISE_PAR_DEFAUT;
  let caisses = [];
  let ouvertures = [];
  let clotures = [];
  let analyses = [];
  let session = creerSessionVide();
  let caisseSession = null;

  // -------------------------------------------------------------------------
  // 4.2 Helpers internes
  // -------------------------------------------------------------------------
  function normaliserBilletages(billetages = []) {
    return (billetages ?? []).map(b =>
      b instanceof BilletageCreateModel ? b.toDto() : new BilletageCreateModel(b).toDto()
    );
  }

  function formaterMontant(montant, devise = deviseCaisse) {
    return formaterMontantDevise(montant, devise);
  }

  // -------------------------------------------------------------------------
  // 4.3 Caisses
  // -------------------------------------------------------------------------
  async function chargerCaisses() {
    const data = await requestJson(URLS.CAISSES);
    caisses = (data ?? []).map(CaisseModel.fromDto);
    return caisses;
  }

  async function creerCaisse(createModel) {
    const data = await requestJson(URLS.CAISSE_AJOUTER, {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(versDto(createModel))
    });
    const caisse = CaisseModel.fromDto(data);
    caisses = [...caisses.filter(c => c.id !== caisse.id), caisse];
    return caisse;
  }

  async function modifierCaisse(payload) {
    const data = await requestJson(URLS.CAISSE_MODIFIER, {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(payload)
    });
    const caisse = CaisseModel.fromDto(data);
    caisses = caisses.map(c => (c.id === caisse.id ? caisse : c));
    return caisse;
  }

  async function desactiverCaisse(caisseId) {
    const data = await requestJson(URLS.CAISSE_DESACTIVER(caisseId), {
      method: HTTP_METHODES.PATCH
    });
    const caisse = CaisseModel.fromDto(data);
    caisses = caisses.map(c => (c.id === caisse.id ? caisse : c));
    return caisse;
  }

  // -------------------------------------------------------------------------
  // 4.4 Ouvertures & billetages
  // -------------------------------------------------------------------------
  async function chargerOuvertures() {
    const data = await requestJson(URLS.OUVERTURES);
    ouvertures = (data ?? []).map(OuvertureCaisseModel.fromDto);
    return ouvertures;
  }

  async function chargerOuvertureActive(caisseId) {
    try {
      const data = await requestJson(URLS.OUVERTURE_ACTIVE(caisseId));
      session.ouverture = data ? OuvertureCaisseModel.fromDto(data) : null;
      return session.ouverture;
    } catch (e) {
      if (e?.response?.status === HTTP_STATUTS.NOT_FOUND) return null;
      throw e;
    }
  }

  async function ouvrirCaisse(createModel) {
    const data = await requestJson(URLS.OUVERTURES, {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(versDto(createModel))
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
    const data = await requestJson(URLS.BILLETAGES_ENTREE(ouvertureCaisseId), {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(billetagesDto)
    });
    session.ouverture = OuvertureCaisseModel.fromDto(data);
    session.billetages = billetagesDto;
    return session.ouverture;
  }

  async function retirerBilletages(ouvertureCaisseId, billetages) {
    const billetagesDto = normaliserBilletages(billetages);
    const data = await requestJson(URLS.BILLETAGES_SORTIE(ouvertureCaisseId), {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(billetagesDto)
    });
    session.ouverture = OuvertureCaisseModel.fromDto(data);
    session.billetages = billetagesDto;
    return session.ouverture;
  }

  // -------------------------------------------------------------------------
  // 4.5 Clôtures & analyses
  // -------------------------------------------------------------------------
  async function calculerAnalyse(clotureCreateModel) {
    const dto = versDto(clotureCreateModel);
    const data = await requestJson(URLS.ANALYSE_CALCULER, {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(dto)
    });
    session.billetages = dto.billetages ?? [];
    session.analyse = null;
    session.analyse = AnalyseClotureModel.fromDto(data);
    return session.analyse;
  }

  async function validerEtCloturer(analyseCreateModel) {
    const data = await requestJson(URLS.ANALYSE_VALIDER_ET_CLOTURER, {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(versDto(analyseCreateModel))
    });
    const cloture = ClotureCaisseModel.fromDto(data);
    clotures = [cloture, ...clotures.filter(c => c.id !== cloture.id)];
    session = creerSessionVide();
    return cloture;
  }

  // -------------------------------------------------------------------------
  // 4.6 Historique & étiquettes
  // -------------------------------------------------------------------------
  async function chargerClotures() {
    const data = await requestJson(URLS.CLOTURES);
    clotures = (data ?? []).map(ClotureCaisseModel.fromDto);
    return clotures;
  }

  async function chargerDernieresAnalyses() {
    const data = await requestJson(URLS.ANALYSES_DERNIERES);
    analyses = (data ?? []).map(AnalyseClotureModel.fromDto);
    return analyses;
  }

  async function chargerAnalysesParCaisse(caisseId) {
    const data = await requestJson(URLS.ANALYSES_PAR_CAISSE(caisseId));
    analyses = (data ?? []).map(AnalyseClotureModel.fromDto);
    return analyses;
  }

  async function chargerDerniereCloture(caisseId) {
    const data = await requestJson(URLS.CLOTURE_DERNIERE(caisseId));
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

  // -------------------------------------------------------------------------
  // 4.7 API publique
  // -------------------------------------------------------------------------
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
