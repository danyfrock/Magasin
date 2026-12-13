/**
 * =============================================================================
 * HISTORIQUE VIEW MODEL
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & URLs API
 * 3. Helpers purs (dates & filtres)
 * 4. Factory createHistoriqueVM
 *    4.1 État interne
 *    4.2 Accesseurs & sélection
 *    4.3 Chargements API
 *    4.4 Filtrage & projection grille
 *    4.5 Formatage
 *    4.6 Synchronisation (pot commun)
 *    4.7 API publique (return)
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createVenteModel } from "../model/venteModel.js";
import { formaterMontantDevise, formaterLibellePaiement } from "../formatage.js";
import { apiCall } from "../httpClient.js";

// =============================================================================
// 2. Constantes & URLs API
// =============================================================================
const URLS = {
  CAISSES: "/api/caisse",
  VENTES:  "/api/ventes",
};

const TYPES_PERIODE = {
  JOUR:  "jour",
  MOIS:  "mois",
  ANNEE: "annee",
};

const LIBELLE_CAISSE_INDISPONIBLE = "N/A";

// =============================================================================
// 3. Helpers purs (dates & filtres)
// =============================================================================
function formaterClePeriode(date, typePeriode) {
  const annee = String(date.getFullYear());
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");

  if (typePeriode === TYPES_PERIODE.JOUR) return `${annee}-${mois}-${jour}`;
  if (typePeriode === TYPES_PERIODE.MOIS) return `${annee}-${mois}`;
  if (typePeriode === TYPES_PERIODE.ANNEE) return annee;
  return null;
}

function correspondPeriode(vente, typePeriode, valeurPeriode) {
  if (!typePeriode || !valeurPeriode) return true;

  const cleAttendue = formaterClePeriode(new Date(vente.date), typePeriode);
  return cleAttendue ? cleAttendue === valeurPeriode : true;
}

function correspondProduit(vente, produit) {
  if (!produit) return true;

  const recherche = produit.trim().toLowerCase();
  if (!recherche) return true;

  return vente.lignes.some(ligne =>
    String(ligne.produit?.nom ?? "").toLowerCase().includes(recherche)
  );
}

function correspondCodeBarre(vente, codeBarre) {
  if (!codeBarre) return true;

  const recherche = codeBarre.trim().toLowerCase();
  if (!recherche) return true;

  const matchVente = String(vente.codeBarre ?? "").toLowerCase().includes(recherche);
  const matchLigne = vente.lignes.some(ligne =>
    String(ligne.produit?.codeBarre ?? "").toLowerCase().includes(recherche)
  );

  return matchVente || matchLigne;
}

function correspondCaisse(vente, caisseId) {
  return !caisseId || String(vente.caisseId) === caisseId;
}

// =============================================================================
// 4. Factory createHistoriqueVM
// =============================================================================
export function createHistoriqueVM() {

  // -------------------------------------------------------------------------
  // 4.1 État interne
  // -------------------------------------------------------------------------
  let ventes = [];
  let venteSelectionnee = null;
  let caisses = [];

  // -------------------------------------------------------------------------
  // 4.2 Accesseurs & sélection
  // -------------------------------------------------------------------------
  function getCaisses() {
    return caisses;
  }

  function getVentes() {
    return ventes;
  }

  function getVenteSelectionnee() {
    return venteSelectionnee;
  }

  function selectionner(id) {
    if (id == null) {
      venteSelectionnee = null;
      return null;
    }
    venteSelectionnee = ventes.find(v => v.id === id) ?? null;
    return venteSelectionnee;
  }

  // -------------------------------------------------------------------------
  // 4.3 Chargements API
  // -------------------------------------------------------------------------
  async function chargerCaisses() {
    caisses = await apiCall(URLS.CAISSES) ?? [];
    return caisses;
  }

  async function chargerVentes() {
    const resultat = await apiCall(URLS.VENTES);
    ventes = (resultat ?? []).map(vente => createVenteModel(vente));
    return ventes;
  }

  // -------------------------------------------------------------------------
  // 4.4 Filtrage & projection grille
  // -------------------------------------------------------------------------
  function filtrer({ typePeriode, valeurPeriode, produit, codeBarre, caisseId }) {
    return ventes.filter(vente =>
      correspondPeriode(vente, typePeriode, valeurPeriode) &&
      correspondProduit(vente, produit) &&
      correspondCodeBarre(vente, codeBarre) &&
      correspondCaisse(vente, caisseId)
    );
  }

  function versLignesGrilleVentes(listeVentes) {
    return (listeVentes ?? []).map(vente => ({
      id: vente.id,
      date: vente.date,
      total: vente.total,
      deviseCaisse: vente.deviseCaisse,
      nombreArticles: vente.nombreArticles,
      caisseId: vente.caisseId,
      nomCaisse: vente.nomCaisse,
      libelleCaisse: vente.caisseId != null
        ? `${vente.caisseId}: ${vente.nomCaisse ?? ""}`
        : LIBELLE_CAISSE_INDISPONIBLE
    }));
  }

  // -------------------------------------------------------------------------
  // 4.5 Formatage
  // -------------------------------------------------------------------------
  function formaterMontant(montant, devise = venteSelectionnee?.deviseCaisse) {
    return formaterMontantDevise(montant, devise);
  }

  function formaterPaiement(paiement, devise = venteSelectionnee?.deviseCaisse) {
    return formaterLibellePaiement(paiement, devise);
  }

  // -------------------------------------------------------------------------
  // 4.6 Synchronisation (pot commun)
  // -------------------------------------------------------------------------
  function synchroniserPotCommun(openDrawer = false) {
    if (!window.potCommun) return;

    if (!venteSelectionnee) {
      window.potCommun.chargerVente(null);
      return;
    }

    window.potCommun.chargerVente(
      venteSelectionnee.toDto(false),
      {
        openDrawer,
        label: `Joint au message : Vente #${venteSelectionnee.id} (${venteSelectionnee.total} ${venteSelectionnee.deviseCaisse})`
      }
    );
  }

  // -------------------------------------------------------------------------
  // 4.7 API publique
  // -------------------------------------------------------------------------
  return {
    getVentes,
    getVenteSelectionnee,
    chargerVentes,
    selectionner,
    filtrer,
    versLignesGrilleVentes,
    synchroniserPotCommun,
    formaterPaiement,
    formaterMontant,
    getCaisses,
    chargerCaisses,
  };
}
