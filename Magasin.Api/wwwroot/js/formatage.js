/**
 * =============================================================================
 * FORMATAGE (MONTANTS & PAIEMENTS)
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes
 * 3. Formatage des montants & paiements
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { DEVISE_PAR_DEFAUT } from "./constants.js";

// =============================================================================
// 2. Constantes
// =============================================================================
const LOCALE_NOMBRE_FR = "fr-FR";

// =============================================================================
// 3. Formatage des montants & paiements
// =============================================================================
export function formaterMontantDevise(montant, devise = DEVISE_PAR_DEFAUT, formaterNombre = null) {
  const deviseFinale = devise || DEVISE_PAR_DEFAUT;
  const valeurNumerique = Number(montant ?? 0);

  if (typeof formaterNombre === "function") {
    return `${formaterNombre(valeurNumerique)} ${deviseFinale}`;
  }

  return `${valeurNumerique.toLocaleString(LOCALE_NOMBRE_FR)} ${deviseFinale}`;
}

export function formaterLibellePaiement(paiement, deviseCaisse = DEVISE_PAR_DEFAUT, formaterNombre = null) {
  if (!paiement) return "";

  const estRendu = Number(paiement.montant) < 0;
  const modeMaj = String(paiement.mode || "").toUpperCase();
  const prefixe = estRendu ? `RENDU ${modeMaj}` : modeMaj;
  const montantFormate = formaterMontantDevise(paiement.montant, deviseCaisse, formaterNombre);

  if (paiement.devise && paiement.devise !== deviseCaisse && paiement.montantOriginal != null) {
    return `${prefixe} : ${montantFormate} (${paiement.montantOriginal} ${paiement.devise})`;
  }

  return `${prefixe} : ${montantFormate}`;
}
