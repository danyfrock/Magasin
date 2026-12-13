/**
 * =============================================================================
 * PRODUITS VIEW MODEL
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & URLs API
 * 3. Helpers purs (images & fichiers)
 * 4. Factory createProduitsVM
 *    4.1 État interne
 *    4.2 Accesseurs & sélection image
 *    4.3 Recherche & projection grille
 *    4.4 Chargements API
 *    4.5 Payload & mutations produit
 *    4.6 Maintenance images
 *    4.7 API publique (return)
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createProduitModel } from "../model/produitModel.js";
import { apiCall, HTTP_METHODES } from "../httpClient.js";

// =============================================================================
// 2. Constantes & URLs API
// =============================================================================
const URLS = {
  PRODUITS:                  "/api/produits",
  PRODUIT_PAR_ID:            (produitId) => `/api/produits/id/${produitId}`,
  PRODUIT_SUPPRIMER:         (id)        => `/api/produits/${id}`,
  IMAGES:                    "/api/image",
  IMAGE_ANALYSE:             "/api/ImageAnalysis/analyze",
  IMAGE_NETTOYER_ORPHELINS:  "/api/image/cleanup-orphans",
  IMAGE_FUSIONNER_DOUBLONS:  "/api/image/merge-duplicates",
};

const DOSSIER_MINIATURES = "/Images";
const SEPARATEUR_CHEMIN_WINDOWS = "\\";

// =============================================================================
// 3. Helpers purs (images & fichiers)
// =============================================================================
function construireUrlImageExistante(imageSwitch) {
  if (!imageSwitch?.imageResponse?.imagePath) return null;
  return `/${imageSwitch.imageResponse.imagePath}`;
}

function construireUrlMiniature(image) {
  if (!image?.imagePath) return "";
  const nomFichier = String(image.imagePath).split(SEPARATEUR_CHEMIN_WINDOWS).pop();
  return `${DOSSIER_MINIATURES}/${nomFichier}`;
}

function fichierVersBase64(fichier) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => {
      const resultat = String(lecteur.result || "");
      resolve(resultat.split(",")[1] || "");
    };
    lecteur.onerror = reject;
    lecteur.readAsDataURL(fichier);
  });
}

// =============================================================================
// 4. Factory createProduitsVM
// =============================================================================
export function createProduitsVM() {

  // -------------------------------------------------------------------------
  // 4.1 État interne
  // -------------------------------------------------------------------------
  /** @type {import("../model/produitModel.js").ProduitModel[]} */
  let produits = [];
  let imageSelectionnee = null;

  // -------------------------------------------------------------------------
  // 4.2 Accesseurs & sélection image
  // -------------------------------------------------------------------------
  function getProduits() {
    return produits;
  }

  function getImageSelectionnee() {
    return imageSelectionnee;
  }

  function setImageSelectionnee(image) {
    imageSelectionnee = image ?? null;
  }

  function reinitialiserSelectionImage() {
    imageSelectionnee = null;
  }

  // -------------------------------------------------------------------------
  // 4.3 Recherche & projection grille
  // -------------------------------------------------------------------------
  function trouverProduitParId(id) {
    const idNum = Number(id);
    if (!Number.isFinite(idNum)) return null;
    return produits.find(p => p.id === idNum) ?? null;
  }

  function versLignesGrille(listeProduits = produits) {
    return (listeProduits ?? []).map(p => ({
      id: p.id,
      codeBarre: p.codeBarre,
      scannableCodebarre: p.scannableCodebarre,
      nom: p.nom,
      prix: p.prix,
      description: p.description,
      image: p.image
    }));
  }

  // -------------------------------------------------------------------------
  // 4.4 Chargements API
  // -------------------------------------------------------------------------
  async function chargerProduits() {
    const data = await apiCall(URLS.PRODUITS);
    produits = Array.isArray(data) ? data.map(createProduitModel) : [];
    return produits;
  }

  async function chargerProduitParId(produitId) {
    const data = await apiCall(URLS.PRODUIT_PAR_ID(produitId));
    return data ? createProduitModel(data) : null;
  }

  async function chargerImages() {
    const images = await apiCall(URLS.IMAGES);
    return Array.isArray(images) ? images : [];
  }

  // -------------------------------------------------------------------------
  // 4.5 Payload & mutations produit
  // -------------------------------------------------------------------------
  async function construireImagePayload(fichier, produitExistant) {
    if (fichier) {
      return {
        imageResponse: null,
        imageData: {
          data: await fichierVersBase64(fichier),
          contentType: fichier.type
        }
      };
    }

    if (imageSelectionnee) {
      return {
        imageResponse: imageSelectionnee,
        imageData: null
      };
    }

    if (produitExistant?.image?.imageResponse) {
      return {
        imageResponse: produitExistant.image.imageResponse,
        imageData: null
      };
    }

    return {
      imageResponse: null,
      imageData: null
    };
  }

  async function analyserImage(imagePayload) {
    return apiCall(URLS.IMAGE_ANALYSE, {
      method: HTTP_METHODES.POST,
      body: JSON.stringify(imagePayload)
    });
  }

  async function enregistrerProduit({ id, codeBarre, nom, prix, description, imagePayload }) {
    const estCreation = id === "";
    const modele = createProduitModel({
      id: estCreation ? null : Number(id),
      codeBarre,
      nom,
      prix,
      description,
      image: imagePayload
    });

    const payload = modele.toDto({ inclureDetails: true });
    const methode = estCreation ? HTTP_METHODES.POST : HTTP_METHODES.PUT;

    const reponse = await apiCall(URLS.PRODUITS, {
      method: methode,
      body: JSON.stringify(payload)
    });

    return reponse ? createProduitModel(reponse) : modele;
  }

  async function supprimerProduit(id) {
    return apiCall(URLS.PRODUIT_SUPPRIMER(id), {
      method: HTTP_METHODES.DELETE
    });
  }

  // -------------------------------------------------------------------------
  // 4.6 Maintenance images
  // -------------------------------------------------------------------------
  async function nettoyerImagesOrphelines() {
    return apiCall(URLS.IMAGE_NETTOYER_ORPHELINS, {
      method: HTTP_METHODES.POST
    });
  }

  async function fusionnerDoublonsImages() {
    return apiCall(URLS.IMAGE_FUSIONNER_DOUBLONS, {
      method: HTTP_METHODES.POST
    });
  }

  // -------------------------------------------------------------------------
  // 4.7 API publique
  // -------------------------------------------------------------------------
  return {
    getProduits,
    getImageSelectionnee,
    setImageSelectionnee,
    reinitialiserSelectionImage,
    trouverProduitParId,
    versLignesGrille,
    chargerProduits,
    chargerProduitParId,
    chargerImages,
    construireUrlImageExistante,
    construireUrlMiniature,
    construireImagePayload,
    analyserImage,
    enregistrerProduit,
    supprimerProduit,
    nettoyerImagesOrphelines,
    fusionnerDoublonsImages
  };
}
