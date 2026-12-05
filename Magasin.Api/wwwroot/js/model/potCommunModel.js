/**
 * @typedef {Object} PotCommunPieceJointeProduit
 * @property {number} id
 * @property {string} label
 */

/**
 * @typedef {Object} PotCommunMessageItem
 * @property {number|string|null} id
 * @property {string} auteur
 * @property {string} message
 * @property {number|null} produitId
 * @property {string|null} produitNom
 * @property {number|null} venteId
 * @property {number|null} venteTotal
 * @property {string|null} dateCreation
 */

/**
 * @param {any} raw
 * @returns {PotCommunMessageItem}
 */
export function normaliserMessagePotCommun(raw = {}) {
  const item = raw && typeof raw === "object" ? raw : {};
  const produitIdRaw = item.produitId ?? item.ProduitId ?? null;
  const venteIdRaw = item.venteId ?? item.VenteId ?? null;
  const venteTotalRaw = item.venteTotal ?? item.VenteTotal ?? null;

  const produitId = produitIdRaw != null && produitIdRaw !== "" ? Number(produitIdRaw) : null;
  const venteId = venteIdRaw != null && venteIdRaw !== "" ? Number(venteIdRaw) : null;
  const venteTotal = venteTotalRaw != null && venteTotalRaw !== "" ? Number(venteTotalRaw) : null;

  return {
    id: item.id ?? item.Id ?? null,
    auteur: String(item.auteur ?? item.Auteur ?? "Utilisateur"),
    message: String(item.message ?? item.Message ?? ""),
    produitId: Number.isFinite(produitId) ? produitId : null,
    produitNom: item.produitNom ?? item.ProduitNom ?? null,
    venteId: Number.isFinite(venteId) ? venteId : null,
    venteTotal: Number.isFinite(venteTotal) ? venteTotal : null,
    dateCreation: item.dateCreation ?? item.DateCreation ?? null
  };
}

export function createPotCommunModel() {
  let venteActive = null;
  let venteLabel = null;
  let venteJointe = false;

  /** @type {PotCommunPieceJointeProduit|null} */
  let produitEnAttente = null;

  /** @type {PotCommunPieceJointeProduit|null} */
  let produitJoint = null;

  function clear() {
    venteActive = null;
    venteLabel = null;
    venteJointe = false;
    produitEnAttente = null;
    produitJoint = null;
  }

  function retirerPieceJointe() {
    if (venteJointe) {
      venteJointe = false;
      if (produitEnAttente) {
        produitJoint = { ...produitEnAttente };
      }
      return;
    }

    produitJoint = null;
    produitEnAttente = null;
  }

  function chargerProduit(produit) {
    const id = typeof produit === "object" ? (produit?.id ?? produit?.Id) : produit;
    if (!id) return false;

    const nom = typeof produit === "object" ? (produit?.nom ?? produit?.Nom) : null;
    const label = nom ? `Produit : ${nom}` : `Produit #${id}`;
    const itemProduit = { id: Number(id), label };

    produitEnAttente = itemProduit;

    if (!venteJointe) {
      produitJoint = itemProduit;
    }

    return true;
  }

  function chargerVente(venteDto, label = null) {
    if (!venteDto) {
      venteActive = null;
      venteLabel = null;
      venteJointe = false;
      if (produitEnAttente) {
        produitJoint = { ...produitEnAttente };
      }
      return;
    }

    venteActive = venteDto;
    venteLabel = label || "Vente en cours";
    venteJointe = true;
    produitJoint = null;
  }

  function consommerProduitApresEnvoi() {
    if (!produitJoint) return;
    produitJoint = null;
    produitEnAttente = null;
    if (venteActive) {
      venteJointe = true;
    }
  }

  function aVenteActiveOuJointe() {
    return Boolean(venteActive || venteJointe);
  }

  function aPieceJointe() {
    return Boolean((venteJointe && venteActive) || produitJoint);
  }

  function getLibellePieceJointe() {
    if (venteJointe && venteActive) {
      return `Pièce jointe : ${venteLabel}`;
    }
    if (produitJoint) {
      return `Pièce jointe : ${produitJoint.label}`;
    }
    return "";
  }

  function construirePayloadEnvoi(utilisateurId, message) {
    const venteAEnvoyer = venteJointe ? venteActive : null;
    const produitAEnvoyer = !venteAEnvoyer ? (produitJoint?.id ?? null) : null;

    if (!message && !venteAEnvoyer && !produitAEnvoyer) {
      return null;
    }

    return {
      utilisateurId: Number(utilisateurId),
      message,
      produitId: produitAEnvoyer,
      vente: venteAEnvoyer
    };
  }

  return {
    clear,
    retirerPieceJointe,
    chargerProduit,
    chargerVente,
    consommerProduitApresEnvoi,
    aVenteActiveOuJointe,
    aPieceJointe,
    getLibellePieceJointe,
    construirePayloadEnvoi
  };
}