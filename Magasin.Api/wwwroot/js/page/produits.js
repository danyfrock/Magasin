/**
 * =============================================================================
 * PRODUITS PAGE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & sélecteurs DOM
 * 3. État interne
 * 4. Initialisation & grille Tabulator
 * 5. Aperçu image, IA & médiathèque
 * 6. Formulaire & CRUD produits
 * 7. Maintenance images, retour & Pot commun
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createProduitsVM } from "../viewModel/produitsVM.js";
import { EVENEMENT_POT_COMMUN_REPRENDRE } from "../constants.js";

// =============================================================================
// 2. Constantes & sélecteurs DOM
// =============================================================================
const PAGINATION_TAILLE_DEFAUT = 15;
const PAGINATION_TAILLES_DISPONIBLES = [10, 15, 25, 50];

const dom = {
  tableProduit:           document.getElementById("produit-table"),
  btnImprimer:            document.getElementById("btn-imprimer"),
  formProduit:            document.getElementById("produit-form"),
  btnSubmit:              document.querySelector('#produit-form button[type="submit"]'),
  btnAnnuler:             document.getElementById("btn-annuler"),
  inputProduitId:         document.getElementById("produit-id"),
  inputCodeBarre:         document.getElementById("code-barre"),
  inputNom:               document.getElementById("nom"),
  inputPrix:              document.getElementById("prix"),
  inputDescription:       document.getElementById("description"),
  inputImage:             document.getElementById("image"),
  btnAjouterImage:        document.getElementById("btn-ajouter-image"),
  btnAnalyserIa:          document.getElementById("btn-analyser-ia"),
  btnChoisirImage:        document.getElementById("btn-choisir-image"),
  btnSupprimerOrphelines: document.getElementById("btn-supprimer-orphelines"),
  btnFusionnerDoublons:   document.getElementById("btn-fusionner-doublons"),
  apercuContainer:        document.getElementById("image-preview-container"),
  apercuImage:            document.getElementById("image-preview"),
  apercuTexteVide:        document.getElementById("image-preview-empty"),
  modalImages:            document.getElementById("modal-images"),
  btnFermerModal:         document.getElementById("btn-fermer-modal"),
  listeImages:            document.getElementById("liste-images"),
  messageSucces:          document.getElementById("message-succes"),
};

// =============================================================================
// 3. État interne
// =============================================================================
const vm = createProduitsVM();
let produitTable = null;

// =============================================================================
// 4. Initialisation & grille Tabulator
// =============================================================================
document.addEventListener("DOMContentLoaded", () => {
  void initialiserPageProduits();
});

async function initialiserPageProduits() {
  initialiserGrille();
  initialiserFormulaire();
  await chargerProduitsSurPage();
}

function initialiserGrille() {
  if (!dom.tableProduit) return;

  produitTable = new Tabulator(dom.tableProduit, {
    layout: "fitColumns",
    pagination: true,
    paginationSize: PAGINATION_TAILLE_DEFAUT,
    paginationSizeSelector: PAGINATION_TAILLES_DISPONIBLES,
    placeholder: "Aucun produit",
    columns: [
      {
        title: "Image",
        field: "image",
        formatter: cell => {
          const img = cell.getValue();
          if (!img?.imageResponse) return "";
          return `<img src="/${img.imageResponse.imagePath}" class="produit-image" alt="Produit">`;
        },
        hozAlign: "center",
        headerSort: false
      },
      {
        title: "Code-barres",
        field: "codeBarre",
        headerFilter: "input",
        sorter: "string"
      },
      {
        title: "Code-barres scannable",
        field: "scannableCodebarre",
        formatter: cell => {
          const base64 = cell.getValue();
          if (!base64) return "";
          return `<img src="data:image/png;base64,${base64}" alt="Code-barres" style="height: 50px; max-width: 180px;">`;
        },
        hozAlign: "center",
        headerSort: false,
        width: 200
      },
      {
        title: "Nom",
        field: "nom",
        headerFilter: "input",
        sorter: "string"
      },
      {
        title: "Prix",
        field: "prix",
        headerFilter: "input",
        sorter: "number",
        hozAlign: "right"
      },
      {
        title: "Description",
        field: "description",
        headerFilter: "input",
        sorter: "string"
      },
      {
        title: "Actions",
        width: 220,
        formatter: () => `
          <button type="button" class="action-btn btn-modifier">Modifier</button>
          <button type="button" class="action-btn btn-supprimer">Supprimer</button>
        `,
        hozAlign: "center",
        headerSort: false,
        cellClick: (event, cell) => {
          const ligne = cell.getRow().getData();
          const bouton = event.target;
          const produit = vm.trouverProduitParId(ligne.id);

          if (bouton.classList.contains("btn-modifier") && produit) {
            chargerProduitDansFormulaire(produit);
          }
          if (bouton.classList.contains("btn-supprimer")) {
            void supprimerProduitSurPage(ligne.id);
          }
        }
      }
    ]
  });

  dom.btnImprimer?.addEventListener("click", () => window.print());
}

// =============================================================================
// 5. Aperçu image, IA & médiathèque
// =============================================================================
function appliquerApercuImage(src, afficherTexteVide) {
  if (afficherTexteVide) {
    dom.apercuContainer?.classList.remove("visible");
    dom.apercuImage?.removeAttribute("src");
    if (dom.apercuTexteVide) dom.apercuTexteVide.style.display = "block";
  } else {
    if (dom.apercuImage && src) {
      dom.apercuImage.src = src;
      dom.apercuImage.style.display = "block";
    }
    if (dom.apercuTexteVide) dom.apercuTexteVide.style.display = "none";
    dom.apercuContainer?.classList.add("visible");
  }

  mettreAJourEtatBoutonIa();
}

function mettreAJourEtatBoutonIa() {
  const fichier = dom.inputImage?.files?.[0];
  const srcApercu = dom.apercuImage?.getAttribute("src") || "";
  const aUneImage = Boolean(fichier || vm.getImageSelectionnee() || srcApercu);

  if (dom.btnAnalyserIa) {
    dom.btnAnalyserIa.disabled = !aUneImage;
  }
}

function afficherImageExistante(imageSwitch) {
  const url = vm.construireUrlImageExistante(imageSwitch);
  if (!url) {
    appliquerApercuImage(null, true);
    return;
  }
  appliquerApercuImage(url, false);
}

function afficherNouvelleImage() {
  vm.reinitialiserSelectionImage();
  const fichier = dom.inputImage?.files?.[0];
  if (!fichier) {
    mettreAJourEtatBoutonIa();
    return;
  }
  appliquerApercuImage(URL.createObjectURL(fichier), false);
}

async function analyserImageAvecIaSurPage() {
  if (!dom.btnAnalyserIa || dom.btnAnalyserIa.disabled) return;

  dom.btnAnalyserIa.disabled = true;
  const texteOriginal = dom.btnAnalyserIa.textContent;
  dom.btnAnalyserIa.textContent = "Analyse...";

  try {
    const fichier = dom.inputImage?.files?.[0] ?? null;
    const imagePayload = await vm.construireImagePayload(fichier, getProduitExistantCourant());
    const resultat = await vm.analyserImage(imagePayload);

    if (resultat?.title && dom.inputNom) {
      dom.inputNom.value = resultat.title;
    }
    if (resultat?.description && dom.inputDescription) {
      dom.inputDescription.value = resultat.description;
    }
  } catch {
    afficherErreur("Erreur lors de l'analyse de l'image par l'IA.");
  } finally {
    dom.btnAnalyserIa.disabled = false;
    dom.btnAnalyserIa.textContent = texteOriginal;
    mettreAJourEtatBoutonIa();
  }
}

async function chargerImagesSurPage(modalImages) {
  try {
    const images = await vm.chargerImages();
    if (!dom.listeImages) return;

    dom.listeImages.replaceChildren();
    const fragment = document.createDocumentFragment();

    images.forEach(image => {
      const div = document.createElement("div");
      div.className = "image-selection";
      div.dataset.imageId = String(image.id);

      const img = document.createElement("img");
      img.src = vm.construireUrlMiniature(image);
      img.alt = "Image";

      div.append(img);
      div.addEventListener("click", () => {
        vm.setImageSelectionnee(image);
        if (dom.inputImage) dom.inputImage.value = "";

        afficherImageExistante({ imageResponse: image, imageData: null });
        modalImages.classList.remove("visible");
        mettreAJourEtatBoutonIa();
      });

      fragment.append(div);
    });

    dom.listeImages.append(fragment);
    modalImages.classList.add("visible");
  } catch {
    afficherErreur("Impossible de charger les images.");
  }
}

// =============================================================================
// 6. Formulaire & CRUD produits
// =============================================================================
function initialiserFormulaire() {
  dom.formProduit?.addEventListener("submit", event => {
    void enregistrerProduitSurPage(event);
  });

  dom.btnAnnuler?.addEventListener("click", nettoyerFormulaire);
  dom.btnAjouterImage?.addEventListener("click", () => dom.inputImage?.click());
  dom.inputImage?.addEventListener("change", afficherNouvelleImage);
  dom.btnAnalyserIa?.addEventListener("click", () => {
    void analyserImageAvecIaSurPage();
  });

  dom.btnChoisirImage?.addEventListener("click", async () => {
    if (dom.modalImages) {
      await chargerImagesSurPage(dom.modalImages);
    }
  });

  dom.btnFermerModal?.addEventListener("click", () => {
    dom.modalImages?.classList.remove("visible");
  });

  dom.btnSupprimerOrphelines?.addEventListener("click", () => {
    void nettoyerImagesOrphelinesSurPage();
  });

  dom.btnFusionnerDoublons?.addEventListener("click", () => {
    void fusionnerDoublonsImagesSurPage();
  });
}

function getProduitExistantCourant() {
  const id = dom.inputProduitId?.value ?? "";
  if (id === "") return null;
  return vm.trouverProduitParId(id);
}

async function chargerProduitsSurPage() {
  try {
    const produits = await vm.chargerProduits();
    produitTable?.setData(vm.versLignesGrille(produits));
  } catch {
    afficherErreur("Impossible de contacter le serveur.");
  }
}

/**
 * @param {import("../model/produitModel.js").ProduitModel} produit
 */
function chargerProduitDansFormulaire(produit) {
  vm.reinitialiserSelectionImage();
  if (dom.inputProduitId) dom.inputProduitId.value = produit.id ?? "";
  if (dom.inputCodeBarre) dom.inputCodeBarre.value = produit.codeBarre ?? "";
  if (dom.inputNom) dom.inputNom.value = produit.nom ?? "";
  if (dom.inputPrix) dom.inputPrix.value = produit.prix ?? "";
  if (dom.inputDescription) dom.inputDescription.value = produit.description ?? "";
  if (dom.inputImage) dom.inputImage.value = "";

  afficherImageExistante(produit.image);
  masquerSucces();
  mettreAJourEtatBoutonIa();
}

async function enregistrerProduitSurPage(event) {
  event.preventDefault();

  if (!dom.btnSubmit || dom.btnSubmit.disabled) return;

  dom.btnSubmit.disabled = true;
  const texteOriginal = dom.btnSubmit.textContent;
  dom.btnSubmit.textContent = "Enregistrement…";

  const id = dom.inputProduitId?.value ?? "";
  const codeBarre = dom.inputCodeBarre?.value.trim() ?? "";
  const nom = dom.inputNom?.value.trim() ?? "";
  const prix = Number(dom.inputPrix?.value);
  const description = dom.inputDescription?.value.trim() ?? "";
  const fichier = dom.inputImage?.files?.[0] ?? null;

  try {
    const imagePayload = await vm.construireImagePayload(fichier, getProduitExistantCourant());
    const produitEnregistre = await vm.enregistrerProduit({
      id,
      codeBarre,
      nom,
      prix,
      description,
      imagePayload
    });

    chargerProduitDansFormulaire(produitEnregistre);
    await chargerProduitsSurPage();
    nettoyerFormulaire();
    afficherSucces();
  } catch {
    afficherErreur("Une erreur est survenue lors de l'enregistrement.");
  } finally {
    dom.btnSubmit.disabled = false;
    dom.btnSubmit.textContent = texteOriginal;
  }
}

async function supprimerProduitSurPage(id) {
  if (!confirm("Voulez-vous vraiment supprimer ce produit ?")) return;

  try {
    await vm.supprimerProduit(id);
    nettoyerFormulaire();
    await chargerProduitsSurPage();
  } catch {
    afficherErreur("Impossible de supprimer le produit.");
  }
}

function nettoyerFormulaire() {
  vm.reinitialiserSelectionImage();
  dom.formProduit?.reset();
  if (dom.inputProduitId) dom.inputProduitId.value = "";
  if (dom.inputCodeBarre) dom.inputCodeBarre.value = "";
  if (dom.inputImage) dom.inputImage.value = "";

  appliquerApercuImage(null, true);
  masquerSucces();
  mettreAJourEtatBoutonIa();
}

function afficherSucces() {
  if (!dom.messageSucces) return;
  dom.messageSucces.textContent = "✓ Produit enregistré";
  dom.messageSucces.classList.add("visible");
}

function masquerSucces() {
  dom.messageSucces?.classList.remove("visible");
}

function afficherErreur(messageTexte) {
  alert(messageTexte);
}

// =============================================================================
// 7. Maintenance images, retour & Pot commun
// =============================================================================
async function nettoyerImagesOrphelinesSurPage() {
  try {
    const resultat = await vm.nettoyerImagesOrphelines();
    alert(`Nettoyage réussi : ${resultat.supprimees} image(s) orpheline(s) supprimée(s).`);

    if (dom.modalImages?.classList.contains("visible")) {
      await chargerImagesSurPage(dom.modalImages);
    }
  } catch {
    afficherErreur("Erreur lors du nettoyage des orphelines.");
  }
}

async function fusionnerDoublonsImagesSurPage() {
  try {
    const resultat = await vm.fusionnerDoublonsImages();
    alert(`Fusion réussie : ${resultat.fusionnees} image(s) traitée(s) (doublons fusionnés et orphelines nettoyées).`);

    if (dom.modalImages?.classList.contains("visible")) {
      await chargerImagesSurPage(dom.modalImages);
    }
  } catch {
    afficherErreur("Erreur lors de la fusion des doublons.");
  }
}

function filtrerProduitParCodeBarre(codeBarre) {
  if (!produitTable) return;

  const valeur = codeBarre
    ? String(codeBarre).trim()
    : "";

  produitTable.setHeaderFilterValue(
    "codeBarre",
    valeur
  );
}

async function reprendreProduitDepuisPotCommun(detail = {}) {
  const { produitId, venteId } = detail ?? {};

  if (venteId || !produitId) {
    console.warn("Reprise produits ignorée depuis le Pot commun :", {
      venteId: venteId ?? null,
      produitId: produitId ?? null,
      raison: venteId ? "venteId présent (priorité vente)" : "produitId manquant"
    });
    return;
  }

  try {
    const produit = await vm.chargerProduitParId(produitId);
    if (!produit?.codeBarre) {
      console.warn("Produit récupéré sans code-barres :", { produitId, produit });
      afficherErreur("Produit ou code-barres introuvable.");
      return;
    }

    filtrerProduitParCodeBarre(produit.codeBarre);
  } catch (error) {
    console.error("Erreur reprise produit dans produits.js :", { produitId, error });
    afficherErreur("Impossible de récupérer le produit pour le filtre.");
  }
}

document.addEventListener(EVENEMENT_POT_COMMUN_REPRENDRE, event => {
  void reprendreProduitDepuisPotCommun(event.detail);
});
