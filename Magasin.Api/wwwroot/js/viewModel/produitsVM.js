import { createProduitModel } from "../model/produitModel.js";

export function createProduitsVM() {
  /** @type {import("../model/produitModel.js").ProduitModel[]} */
  let produits = [];
  let imageSelectionnee = null;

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

  async function chargerProduits() {
    const data = await apiCall("/api/produits");
    produits = Array.isArray(data) ? data.map(createProduitModel) : [];
    return produits;
  }

  async function chargerProduitParId(produitId) {
    const data = await apiCall(`/api/produits/id/${produitId}`);
    return data ? createProduitModel(data) : null;
  }

  async function chargerImages() {
    const images = await apiCall("/api/image");
    return Array.isArray(images) ? images : [];
  }

  function construireUrlImageExistante(imageSwitch) {
    if (!imageSwitch?.imageResponse?.imagePath) return null;
    return "/" + imageSwitch.imageResponse.imagePath;
  }

  function construireUrlMiniature(image) {
    if (!image?.imagePath) return "";
    const nomFichier = String(image.imagePath).split("\\").pop();
    return `/Images/${nomFichier}`;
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
    return apiCall("/api/ImageAnalysis/analyze", {
      method: "POST",
      body: JSON.stringify(imagePayload)
    });
  }

  async function enregistrerProduit({ id, codeBarre, nom, prix, description, imagePayload }) {
    const modele = createProduitModel({
      id: id === "" ? null : Number(id),
      codeBarre,
      nom,
      prix,
      description,
      image: imagePayload
    });

    const payload = modele.toDto({ inclureDetails: true });

    let reponse;
    if (id === "") {
      reponse = await apiCall("/api/produits", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    } else {
      reponse = await apiCall("/api/produits", {
        method: "PUT",
        body: JSON.stringify(payload)
      });
    }

    return reponse ? createProduitModel(reponse) : modele;
  }

  async function supprimerProduit(id) {
    return apiCall(`/api/produits/${id}`, {
      method: "DELETE"
    });
  }

  async function nettoyerImagesOrphelines() {
    return apiCall("/api/image/cleanup-orphans", {
      method: "POST"
    });
  }

  async function fusionnerDoublonsImages() {
    return apiCall("/api/image/merge-duplicates", {
      method: "POST"
    });
  }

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