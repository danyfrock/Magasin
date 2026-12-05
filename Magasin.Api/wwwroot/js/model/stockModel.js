/**
 * @typedef {Object} StockSource
 * @property {number|string|null} [id]
 * @property {number|string|null} [produitId]
 * @property {string|null} [produitNom]
 * @property {string|null} [nom]
 * @property {string|null} [codeBarre]
 * @property {string|null} [scannableCodebarre]
 * @property {number|string|null} [quantite]
 */

/**
 * @typedef {Object} StockModel
 * @property {number|null} id
 * @property {number|null} produitId
 * @property {string} produitNom
 * @property {string|null} codeBarre
 * @property {string|null} scannableCodebarre
 * @property {number} quantite
 * @property {() => boolean} aDesEtiquettes
 * @property {() => { codeBarre: string|null, quantite: number }} toDto
 */

/**
 * @param {number|string|null|undefined} valeur
 * @returns {number|null}
 */
function normaliserId(valeur) {
  if (valeur == null || valeur === "") return null;
  const id = Number(valeur);
  return Number.isFinite(id) ? id : null;
}

/**
 * @param {number|string|null|undefined} valeur
 * @returns {number}
 */
function normaliserEntier(valeur) {
  const nombre = Number(valeur);
  return Number.isFinite(nombre) ? Math.trunc(nombre) : 0;
}

/**
 * @param {string|null|undefined} valeur
 * @returns {string}
 */
function normaliserTexte(valeur) {
  return valeur == null ? "" : String(valeur).trim();
}

/**
 * @param {StockSource} [source={}]
 * @returns {StockModel}
 */
export function createStockModel(source = {}) {
  const data = source && typeof source === "object" ? source : {};

  const id = normaliserId(data.id);
  const produitId = normaliserId(data.produitId);
  const produitNom =
    normaliserTexte(data.produitNom ?? data.nom) ||
    (produitId !== null ? `Produit #${produitId}` : "Produit sans nom");
  const codeBarre = normaliserTexte(data.codeBarre) || null;
  const scannableCodebarre = normaliserTexte(data.scannableCodebarre) || null;
  const quantite = normaliserEntier(data.quantite);

  function aDesEtiquettes() {
    return quantite > 0;
  }

  function toDto() {
    return {
      codeBarre,
      quantite
    };
  }

  return {
    id,
    produitId,
    produitNom,
    codeBarre,
    scannableCodebarre,
    quantite,
    aDesEtiquettes,
    toDto
  };
}