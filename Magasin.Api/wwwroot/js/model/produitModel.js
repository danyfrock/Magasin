/**
 * @typedef {Object} ProduitImageData
 * @property {string} data
 * @property {string} contentType
 */

/**
 * @typedef {Object} ProduitImageResponse
 * @property {number|string} [id]
 * @property {string} [imagePath]
 */

/**
 * @typedef {Object} ProduitImageSwitch
 * @property {ProduitImageResponse|null} [imageResponse]
 * @property {ProduitImageData|null} [imageData]
 */

/**
 * @typedef {Object} ProduitSource
 * @property {number|string|null} [id]
 * @property {number|string|null} [produitId]
 * @property {string|null} [nom]
 * @property {string|null} [produitNom]
 * @property {number|string|null} [prix]
 * @property {number|string|null} [prixUnitaire]
 * @property {string|null} [codeBarre]
 * @property {string|null} [description]
 * @property {string|null} [scannableCodebarre]
 * @property {ProduitImageSwitch|null} [image]
 */

/**
 * @typedef {Object} ProduitModel
 * @property {number|null} id
 * @property {string} nom
 * @property {number} prix
 * @property {string|null} codeBarre
 * @property {string|null} description
 * @property {string|null} scannableCodebarre
 * @property {ProduitImageSwitch|null} image
 * @property {() => Object} toDto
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
function normaliserNombre(valeur) {
  if (typeof valeur === "number") {
    return Number.isFinite(valeur) ? valeur : 0;
  }
  if (typeof valeur === "string" && valeur.trim() !== "") {
    const nombre = Number(valeur);
    return Number.isFinite(nombre) ? nombre : 0;
  }
  return 0;
}

/**
 * @param {string|null|undefined} valeur
 * @returns {string}
 */
function normaliserTexte(valeur) {
  return valeur == null ? "" : String(valeur).trim();
}

/**
 * @param {ProduitImageSwitch|null|undefined} image
 * @returns {ProduitImageSwitch|null}
 */
function normaliserImage(image) {
  if (!image || typeof image !== "object") return null;
  return {
    imageResponse: image.imageResponse ?? null,
    imageData: image.imageData ?? null
  };
}

/**
 * @param {ProduitSource} [source={}]
 * @returns {ProduitModel}
 */
export function createProduitModel(source = {}) {
  const data = source && typeof source === "object" ? source : {};

  const id = normaliserId(data.id ?? data.produitId);

  const nom =
    normaliserTexte(data.nom ?? data.produitNom) ||
    (id !== null ? `Produit #${id}` : "Produit inconnu");

  const prix = Math.max(0, normaliserNombre(data.prix ?? data.prixUnitaire));

  const codeBarre = normaliserTexte(data.codeBarre) || null;

  const descriptionTexte = normaliserTexte(data.description);
  const description = descriptionTexte || null;

  const scannableTexte = normaliserTexte(data.scannableCodebarre);
  const scannableCodebarre = scannableTexte || null;

  const image = normaliserImage(data.image);

  /**
   * DTO de base (compatible caisse / lignes de vente) ou complet avec options.
   * @param {{ inclureDetails?: boolean }} [options]
   */
  function toDto(options = {}) {
    const base = {
      id,
      nom,
      prix,
      codeBarre
    };

    if (!options?.inclureDetails) {
      return base;
    }

    return {
      ...base,
      description,
      image
    };
  }

  return {
    id,
    nom,
    prix,
    codeBarre,
    description,
    scannableCodebarre,
    image,
    toDto
  };
}