/**
 * =============================================================================
 * CAISSE VIEW MODEL
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & URLs API
 * 3. Helpers d'accès session (isolation du stockage)
 * 4. Factory createPosVM
 *    4.1 État interne
 *    4.2 Accesseurs / mutateurs (devise, vente)
 *    4.3 Formatage
 *    4.4 Chargements API
 *    4.5 Enregistrement
 *    4.6 Synchronisation (pot commun)
 *    4.7 API publique (return)
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createVenteModel } from "../model/venteModel.js";
import { formaterMontantDevise, formaterLibellePaiement } from "../formatage.js";
import { DEVISE_PAR_DEFAUT, CLE_SESSION_CAISSE } from "../constants.js";
import { apiCall, HTTP_METHODES } from "../httpClient.js";

// =============================================================================
// 2. Constantes & URLs API
// =============================================================================
const URLS = {
  PRODUIT_PAR_CODE: (codeBarre) => `/api/produits/${encodeURIComponent(codeBarre)}`,
  PRODUIT_PAR_ID:   (produitId) => `/api/produits/id/${produitId}`,
  VENTE_PAR_ID:     (venteId)   => `/api/ventes/${venteId}`,
  VENTES:           "/api/ventes",
  CAISSE_DEVISE:    "/api/caisse/devise",
};

// =============================================================================
// 3. Helpers d'accès session (isolation du stockage)
//    → Si un jour on change de mécanisme (localStorage, IndexedDB, cookie…),
//      on ne touche qu'ici.
// =============================================================================
function getSessionCaisse() {
  try {
    const raw = sessionStorage.getItem(CLE_SESSION_CAISSE);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getOuvertureCaisseId() {
  return getSessionCaisse()?.ouvertureId ?? null;
}

// =============================================================================
// 4. Factory createPosVM
// =============================================================================
export function createPosVM() {

  // -------------------------------------------------------------------------
  // 4.1 État interne
  // -------------------------------------------------------------------------
  let deviseCaisse = DEVISE_PAR_DEFAUT;
  let vente = createVenteModel({ deviseCaisse });

  // -------------------------------------------------------------------------
  // 4.2 Accesseurs / mutateurs
  // -------------------------------------------------------------------------
  function getDevise() {
    return deviseCaisse;
  }

  function setDevise(devise) {
    deviseCaisse = devise || DEVISE_PAR_DEFAUT;
    vente.deviseCaisse = deviseCaisse;
  }

  function getVente() {
    return vente;
  }

  function setVente(source) {
    vente = createVenteModel({
      ...source,
      deviseCaisse: source?.deviseCaisse || deviseCaisse
    });
  }

  function reinitialiser() {
    vente = createVenteModel({ deviseCaisse });
  }

  // -------------------------------------------------------------------------
  // 4.3 Formatage
  // -------------------------------------------------------------------------
  function formaterMontant(montant, devise = vente.deviseCaisse) {
    return formaterMontantDevise(montant, devise);
  }

  function formaterPaiement(paiement, devise = vente.deviseCaisse) {
    return formaterLibellePaiement(paiement, devise);
  }

  // -------------------------------------------------------------------------
  // 4.4 Chargements API
  // -------------------------------------------------------------------------
  async function chargerProduit(codeBarre) {
    return apiCall(URLS.PRODUIT_PAR_CODE(codeBarre));
  }

  async function chargerProduitParId(produitId) {
    return apiCall(URLS.PRODUIT_PAR_ID(produitId));
  }

  async function chargerVente(venteId) {
    return apiCall(URLS.VENTE_PAR_ID(venteId));
  }

  async function chargerDeviseCaisse() {
    try {
      const data = await apiCall(URLS.CAISSE_DEVISE);
      const deviseChargee = data?.deviseCaisse || data?.DeviseCaisse || DEVISE_PAR_DEFAUT;
      setDevise(deviseChargee);
      return deviseCaisse;
    } catch {
      // Fallback silencieux : on garde / remet la devise par défaut
      setDevise(DEVISE_PAR_DEFAUT);
      return deviseCaisse;
    }
  }

  // -------------------------------------------------------------------------
  // 4.5 Enregistrement
  // -------------------------------------------------------------------------
  async function enregistrerVente(estFinalisee = true, rendu = 0) {
    vente.setOuvertureCaisseId(getOuvertureCaisseId());

    return apiCall(URLS.VENTES, {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(vente.toDto(estFinalisee, rendu))
    });
  }

  // -------------------------------------------------------------------------
  // 4.6 Synchronisation (pot commun)
  // -------------------------------------------------------------------------
  function synchroniserPotCommun() {
    if (!window.potCommun) return;

    if (vente.lignes.length === 0) {
      window.potCommun.chargerVente(null);
      return;
    }

    window.potCommun.chargerVente(
      vente.toDto(false),
      {
        openDrawer: false,
        label: `Joint au message : Vente en cours (${formaterMontant(vente.total)})`
      }
    );
  }

  // -------------------------------------------------------------------------
  // 4.7 API publique
  // -------------------------------------------------------------------------
  return {
    // État
    getVente,
    setVente,
    reinitialiser,
    getDevise,
    setDevise,

    // Formatage
    formaterMontant,
    formaterPaiement,

    // API
    chargerProduit,
    chargerProduitParId,
    chargerVente,
    enregistrerVente,
    chargerDeviseCaisse,

    // Divers
    synchroniserPotCommun
  };
}