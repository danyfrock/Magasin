import { createProduitsVM } from "../viewModel/produitsVM.js";

const vm = createProduitsVM();
let produitTable = null;

document.addEventListener("DOMContentLoaded", () => {
  void initialiserPageProduits();
});

async function initialiserPageProduits() {
  initialiserGrille();
  initialiserFormulaire();
  await chargerProduitsSurPage();
}

// --- Aperçu image & IA ---
function appliquerApercuImage(src, afficherTexteVide) {
  const container = document.getElementById("image-preview-container");
  const image = document.getElementById("image-preview");
  const texte = document.getElementById("image-preview-empty");

  if (afficherTexteVide) {
    container?.classList.remove("visible");
    image?.removeAttribute("src");
    if (texte) texte.style.display = "block";
  } else {
    if (image && src) {
      image.src = src;
      image.style.display = "block";
    }
    if (texte) texte.style.display = "none";
    container?.classList.add("visible");
  }

  mettreAJourEtatBoutonIa();
}

function mettreAJourEtatBoutonIa() {
  const fichier = document.getElementById("image")?.files?.[0];
  const imagePreview = document.getElementById("image-preview");
  const srcApercu = imagePreview?.getAttribute("src") || "";
  const aUneImage = Boolean(fichier || vm.getImageSelectionnee() || srcApercu);

  const boutonAnalyserIa = document.getElementById("btn-analyser-ia");
  if (boutonAnalyserIa) {
    boutonAnalyserIa.disabled = !aUneImage;
  }
}

function getProduitExistantCourant() {
  const id = document.getElementById("produit-id")?.value ?? "";
  if (id === "") return null;
  return vm.trouverProduitParId(id);
}

// --- Grille Tabulator ---
function initialiserGrille() {
  produitTable = new Tabulator("#produit-table", {
    layout: "fitColumns",
    pagination: true,
    paginationSize: 15,
    paginationSizeSelector: [10, 15, 25, 50],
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

  document.getElementById("btn-imprimer")?.addEventListener("click", () => window.print());
}

// --- Formulaire & Modale ---
function initialiserFormulaire() {
  const formulaire = document.getElementById("produit-form");
  const boutonAnnuler = document.getElementById("btn-annuler");
  const boutonAjouterImage = document.getElementById("btn-ajouter-image");
  const champImage = document.getElementById("image");
  const boutonAnalyserIa = document.getElementById("btn-analyser-ia");
  const boutonChoisirImage = document.getElementById("btn-choisir-image");
  const modalImages = document.getElementById("modal-images");
  const boutonFermerModal = document.getElementById("btn-fermer-modal");

  formulaire?.addEventListener("submit", event => {
    void enregistrerProduitSurPage(event);
  });

  boutonAnnuler?.addEventListener("click", nettoyerFormulaire);
  boutonAjouterImage?.addEventListener("click", () => champImage?.click());
  champImage?.addEventListener("change", afficherNouvelleImage);
  boutonAnalyserIa?.addEventListener("click", () => {
    void analyserImageAvecIaSurPage();
  });

  boutonChoisirImage?.addEventListener("click", async () => {
    if (modalImages) {
      await chargerImagesSurPage(modalImages);
    }
  });

  boutonFermerModal?.addEventListener("click", () => {
    modalImages?.classList.remove("visible");
  });

  document.getElementById("btn-supprimer-orphelines")?.addEventListener("click", () => {
    void nettoyerImagesOrphelinesSurPage();
  });

  document.getElementById("btn-fusionner-doublons")?.addEventListener("click", () => {
    void fusionnerDoublonsImagesSurPage();
  });
}

async function chargerImagesSurPage(modalImages) {
  try {
    const images = await vm.chargerImages();
    const liste = document.getElementById("liste-images");
    if (!liste) return;

    liste.replaceChildren();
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
        const champImage = document.getElementById("image");
        if (champImage) champImage.value = "";

        afficherImageExistante({ imageResponse: image, imageData: null });
        modalImages.classList.remove("visible");
        mettreAJourEtatBoutonIa();
      });

      fragment.append(div);
    });

    liste.append(fragment);
    modalImages.classList.add("visible");
  } catch {
    afficherErreur("Impossible de charger les images.");
  }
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
  document.getElementById("produit-id").value = produit.id ?? "";
  document.getElementById("code-barre").value = produit.codeBarre ?? "";
  document.getElementById("nom").value = produit.nom ?? "";
  document.getElementById("prix").value = produit.prix ?? "";
  document.getElementById("description").value = produit.description ?? "";
  document.getElementById("image").value = "";

  afficherImageExistante(produit.image);
  masquerSucces();
  mettreAJourEtatBoutonIa();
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
  const fichier = document.getElementById("image")?.files?.[0];
  if (!fichier) {
    mettreAJourEtatBoutonIa();
    return;
  }
  appliquerApercuImage(URL.createObjectURL(fichier), false);
}

async function analyserImageAvecIaSurPage() {
  const boutonAnalyserIa = document.getElementById("btn-analyser-ia");
  if (!boutonAnalyserIa || boutonAnalyserIa.disabled) return;

  boutonAnalyserIa.disabled = true;
  const texteOriginal = boutonAnalyserIa.textContent;
  boutonAnalyserIa.textContent = "Analyse...";

  try {
    const fichier = document.getElementById("image")?.files?.[0] ?? null;
    const imagePayload = await vm.construireImagePayload(fichier, getProduitExistantCourant());
    const resultat = await vm.analyserImage(imagePayload);

    if (resultat?.title) {
      document.getElementById("nom").value = resultat.title;
    }
    if (resultat?.description) {
      document.getElementById("description").value = resultat.description;
    }
  } catch {
    afficherErreur("Erreur lors de l'analyse de l'image par l'IA.");
  } finally {
    boutonAnalyserIa.disabled = false;
    boutonAnalyserIa.textContent = texteOriginal;
    mettreAJourEtatBoutonIa();
  }
}

async function enregistrerProduitSurPage(event) {
  event.preventDefault();

  const boutonSubmit = document.querySelector('#produit-form button[type="submit"]');
  if (!boutonSubmit || boutonSubmit.disabled) return;

  boutonSubmit.disabled = true;
  const texteOriginal = boutonSubmit.textContent;
  boutonSubmit.textContent = "Enregistrement…";

  const id = document.getElementById("produit-id").value;
  const codeBarre = document.getElementById("code-barre").value.trim();
  const nom = document.getElementById("nom").value.trim();
  const prix = Number(document.getElementById("prix").value);
  const description = document.getElementById("description").value.trim();
  const fichier = document.getElementById("image")?.files?.[0] ?? null;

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
    boutonSubmit.disabled = false;
    boutonSubmit.textContent = texteOriginal;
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
  document.getElementById("produit-form")?.reset();
  document.getElementById("produit-id").value = "";
  document.getElementById("code-barre").value = "";
  document.getElementById("image").value = "";

  appliquerApercuImage(null, true);
  masquerSucces();
  mettreAJourEtatBoutonIa();
}

function afficherSucces() {
  const message = document.getElementById("message-succes");
  if (!message) return;
  message.textContent = "✓ Produit enregistré";
  message.classList.add("visible");
}

function masquerSucces() {
  document.getElementById("message-succes")?.classList.remove("visible");
}

function afficherErreur(messageTexte) {
  alert(messageTexte);
}

async function nettoyerImagesOrphelinesSurPage() {
  try {
    const resultat = await vm.nettoyerImagesOrphelines();
    alert(`Nettoyage réussi : ${resultat.supprimees} image(s) orpheline(s) supprimée(s).`);

    const modalImages = document.getElementById("modal-images");
    if (modalImages?.classList.contains("visible")) {
      await chargerImagesSurPage(modalImages);
    }
  } catch {
    afficherErreur("Erreur lors du nettoyage des orphelines.");
  }
}

async function fusionnerDoublonsImagesSurPage() {
  try {
    const resultat = await vm.fusionnerDoublonsImages();
    alert(`Fusion réussie : ${resultat.fusionnees} image(s) traitée(s) (doublons fusionnés et orphelines nettoyées).`);

    const modalImages = document.getElementById("modal-images");
    if (modalImages?.classList.contains("visible")) {
      await chargerImagesSurPage(modalImages);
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

document.addEventListener("pot-commun:reprendre", event => {
  void reprendreProduitDepuisPotCommun(event.detail);
});