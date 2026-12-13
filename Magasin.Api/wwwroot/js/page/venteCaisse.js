/**
 * =============================================================================
 * VENTE CAISSE
 * =============================================================================
 *
 * Structure du fichier :
 *
 * 1. Imports
 * 2. Constantes & DOM
 * 3. État
 * 4. Paiements
 * 5. Panier
 * 6. Produits
 * 7. Vente
 * 8. Pot commun
 * 9. Événements
 * 10. Initialisation
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { imprimerTicketCaisse } from "../ticket.js";
import { createProductPicker } from "../product-picker.js";
import { createPosVM } from "../viewModel/posVM.js";
import {
  ACTION_PLUS,
  ACTION_MOINS,
  ACTION_SUPPRIMER,
  MODE_ESPECES,
  MODE_CARTE,
  MODE_AIRTEL,
  MODE_MOOV
} from "../model/venteModel.js";
import { EVENEMENT_POT_COMMUN_REPRENDRE } from "../constants.js";

// =============================================================================
// 2. Constantes & DOM
// =============================================================================
const ACTION_POT = "pot";
const getElement = id => document.getElementById(id);

const dom = {
  montantPayeInput: getElement("montantPaye"),
  montantRenduInput: getElement("montantRendu"),
  listePaiements: getElement("paiements-effectues"),
  tbodyPanier: getElement("panier"),

  totalElement: getElement("total"),
  dejaPayeElement: getElement("dejaPaye"),
  resteAPayerElement: getElement("resteAPayer"),
  ligneARendreElement: getElement("ligneARendre"),
  aRendreElement: getElement("aRendre"),

  btnValider: getElement("validerVente"),
  btnAnnuler: getElement("annulerVente"),
  btnImprimer: getElement("imprimerTicketAuto"),
  btnRendre: getElement("btnRendre"),

  inputScan: getElement("scan"),
  btnRechercherProduit: getElement("btnRechercherProduit"),

  btnPayerEspeces: getElement("payerEspeces"),
  btnPayerCarte: getElement("payerCarte"),
  btnPayerAirtel: getElement("payerAirtel"),
  btnPayerMoov: getElement("payerMoov"),

  btnPayerAutreDevise: getElement("payerAutreDevise"),
  btnAnnulerPaiementDevise: getElement("annulerPaiementDevise"),
  btnValiderPaiementDevise: getElement("validerPaiementDevise"),

  modalAutreDevise: getElement("modalAutreDevise"),
  converterModal: getElement("converterModal")
};

// =============================================================================
// 3. État
// =============================================================================
const vm = createPosVM();

const productPicker = createProductPicker({
  mode: "modal",
  htmlUrl: "../components/product-picker.html"
});

// =============================================================================
// 4. Paiements
// =============================================================================

// Saisie
function lireMontantRenduSaisi() {
  return Number(dom.montantRenduInput?.value) || 0;
}

// Liste
function afficherListePaiements() {
  const vente = vm.getVente();
  dom.listePaiements?.replaceChildren();

  if (vente.paiements.length === 0) {
    const message = document.createElement("em");
    message.textContent = "Aucun paiement";
    dom.listePaiements?.append(message);
    return;
  }

  const fragment = document.createDocumentFragment();

  vente.paiements.forEach((paiement, index) => {
    const ligne = document.createElement("div");
    const libelle = document.createElement("span");
    const bouton = document.createElement("button");

    libelle.textContent = vm.formaterPaiement(paiement);
    bouton.type = "button";
    bouton.className = "btn-supprimer-paiement";
    bouton.dataset.index = String(index);
    bouton.textContent = "✕";

    ligne.append(libelle, bouton);
    fragment.append(ligne);
  });

  dom.listePaiements?.append(fragment);
}

// Affichage
function mettreAJourAffichagePaiement() {
  const vente = vm.getVente();
  const total = vente.total;
  const paye = vente.totalPaye;
  const reste = vente.resteAPayer;
  const aRendre = vente.aRendre;

  if (dom.totalElement) dom.totalElement.textContent = vm.formaterMontant(total);
  if (dom.dejaPayeElement) dom.dejaPayeElement.textContent = vm.formaterMontant(paye);
  if (dom.resteAPayerElement) {
    dom.resteAPayerElement.textContent = vm.formaterMontant(reste);
    dom.resteAPayerElement.style.color = reste === 0 ? "green" : "orange";
  }

  if (aRendre > 0) {
    if (dom.aRendreElement) dom.aRendreElement.textContent = vm.formaterMontant(aRendre);
    if (dom.ligneARendreElement) dom.ligneARendreElement.style.display = "block";
  } else if (dom.ligneARendreElement) {
    dom.ligneARendreElement.style.display = "none";
  }

  afficherListePaiements();
  if (dom.btnValider) {
    dom.btnValider.disabled = !(vente.lignes.length > 0 && reste === 0 && aRendre === 0);
  }
  vm.synchroniserPotCommun();
}

// =============================================================================
// 5. Panier
// =============================================================================

// Boutons
function creerBoutonPanier(id, action, libelle) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = (action === ACTION_SUPPRIMER || action === ACTION_POT)
    ? "btn-supprimer"
    : "btn-qty";
  bouton.dataset.id = String(id);
  bouton.dataset.action = action;
  bouton.textContent = libelle;
  return bouton;
}

// Affichage
function afficherPanier() {
  const vente = vm.getVente();
  dom.tbodyPanier?.replaceChildren();
  const fragment = document.createDocumentFragment();

  vente.lignes.forEach(ligne => {
    const tr = document.createElement("tr");
    const tdNom = document.createElement("td");
    const tdPrix = document.createElement("td");
    const tdActions = document.createElement("td");
    const spanQuantite = document.createElement("span");

    tdNom.textContent = ligne.produit.nom;
    tdPrix.textContent = vm.formaterMontant(ligne.produit.prix);
    spanQuantite.textContent = String(ligne.quantite);

    tdActions.append(
      spanQuantite,
      creerBoutonPanier(ligne.produit.id, ACTION_PLUS, "+"),
      creerBoutonPanier(ligne.produit.id, ACTION_MOINS, "-"),
      creerBoutonPanier(ligne.produit.id, ACTION_SUPPRIMER, "Supprimer"),
      creerBoutonPanier(ligne.produit.id, ACTION_POT, "Envoyer dans le pot")
    );

    tr.append(tdNom, tdPrix, tdActions);
    fragment.append(tr);
  });

  dom.tbodyPanier?.append(fragment);
  mettreAJourAffichagePaiement();
}

// =============================================================================
// 6. Produits
// =============================================================================

// Ajout
function ajouterProduitSurPage(produit) {
  vm.getVente().ajouterProduit(produit);
  afficherPanier();
}

// Scan
async function traiterCodeScan(code) {
  const codeNormalise = String(code ?? "").trim();
  if (!codeNormalise) return;

  if (dom.inputScan) dom.inputScan.value = "";

  try {
    const produit = await vm.chargerProduit(codeNormalise);

    if (!produit) {
      alert("Produit inconnu");
      return;
    }

    ajouterProduitSurPage(produit);
  } catch (error) {
    console.error("Erreur lors du chargement du produit scanné :", error);
    alert("Produit inconnu ou erreur serveur");
  }
}

// Sélection
function selectionnerCodeBarreDansScan(codeBarre) {
  if (!codeBarre || !dom.inputScan) return;

  dom.inputScan.value = codeBarre;
  dom.inputScan.focus();
  void traiterCodeScan(codeBarre);
}

// =============================================================================
// 7. Vente
// =============================================================================

// Paiement
function ajouterPaiementSurPage(mode) {
  const vente = vm.getVente();
  let montant = Number(dom.montantPayeInput?.value);

  if (!montant || montant <= 0) {
    montant = Math.max(0, vente.total - vente.totalPaye);
  }

  if (montant <= 0) return;

  vente.ajouterPaiement(mode, montant, vm.getDevise(), montant);
  if (dom.montantPayeInput) {
    dom.montantPayeInput.value = "";
    dom.montantPayeInput.focus();
  }
  mettreAJourAffichagePaiement();
}

// Rendu
function rendreMonnaieSurPage() {
  const montant = lireMontantRenduSaisi();
  if (montant <= 0) return;

  vm.getVente().ajouterPaiement(MODE_ESPECES, -montant, vm.getDevise(), -montant);
  if (dom.montantRenduInput) {
    dom.montantRenduInput.value = "";
    dom.montantRenduInput.focus();
  }
  mettreAJourAffichagePaiement();
}

// Devise
function fermerModalDevise() {
  dom.modalAutreDevise?.close();
  dom.converterModal?.reset();
}

// Devise
function ajouterPaiementAutreDeviseSurPage() {
  const conversion = dom.converterModal?.getLastConversion();

  if (!conversion || !conversion.montant || conversion.montant <= 0) {
    alert("Conversion non disponible ou montant invalide");
    return;
  }

  vm.getVente().ajouterPaiement(
    MODE_ESPECES,
    conversion.montant,
    conversion.devise,
    conversion.montantOriginal
  );

  mettreAJourAffichagePaiement();
  fermerModalDevise();
}

// Paiement
function supprimerPaiementSurPage(index) {
  if (!Number.isInteger(index) || index < 0) return;

  vm.getVente().supprimerPaiement(index);
  mettreAJourAffichagePaiement();
}

// Réinitialisation
function reinitialiserPageCaisse() {
  vm.reinitialiser();
  if (dom.montantPayeInput) dom.montantPayeInput.value = "";
  if (dom.montantRenduInput) dom.montantRenduInput.value = "";
  afficherPanier();
  window.potCommun?.clear();
  dom.inputScan?.focus();
}

// Validation
async function validerVenteSurPage() {
  const renduEnCours = lireMontantRenduSaisi();

  if (renduEnCours > 0) {
    alert("Tu as saisi un montant à rendre sans cliquer sur « Rendre » (ou efface le champ).");
    dom.montantRenduInput?.focus();
    return;
  }

  const vente = vm.getVente();

  if (vente.lignes.length === 0) {
    alert("Panier vide");
    return;
  }

  if (vente.totalPaye < vente.total) {
    alert(`Il reste ${vm.formaterMontant(vente.total - vente.totalPaye)}`);
    return;
  }

  try {
    await vm.enregistrerVente(true, renduEnCours);

    if (dom.btnImprimer?.checked) {
      imprimerTicketCaisse(vente.toTicketData(vm.formaterMontant));
    }

    reinitialiserPageCaisse();
    console.log("Vente enregistrée avec succès.");
  } catch (error) {
    console.error("Erreur lors de la validation de la vente :", error);
    alert("Erreur lors de la validation de la vente.");
  }
}

// Annulation
function annulerVenteSurPage() {
  const vente = vm.getVente();

  if (vente.lignes.length === 0 && vente.paiements.length === 0) return;

  if (confirm("Annuler la vente ?")) {
    reinitialiserPageCaisse();
  }
}

// =============================================================================
// 8. Pot commun
// =============================================================================

// Reprise
async function reprendreDepuisPotCommun(detail = {}) {
  const { venteId, produitId } = detail;

  if (venteId) {
    try {
      const vente = await vm.chargerVente(venteId);

      if (!vente) {
        console.warn(`Reprise impossible : vente ${venteId} introuvable.`);
        return;
      }

      vm.setVente(vente);

      if (dom.montantRenduInput) {
        dom.montantRenduInput.value = vente.rendu ? String(vente.rendu) : "";
      }

      afficherPanier();
    } catch (error) {
      console.error(`Erreur lors de la reprise de la vente ${venteId} :`, error);
    }

    return;
  }

  if (produitId) {
    try {
      const produit = await vm.chargerProduitParId(produitId);

      if (!produit) {
        console.warn(`Reprise impossible : produit ${produitId} introuvable.`);
        return;
      }

      ajouterProduitSurPage(produit);
    } catch (error) {
      console.error(`Erreur lors de la reprise du produit ${produitId} :`, error);
    }
  }
}

// =============================================================================
// 9. Événements
// =============================================================================
dom.btnPayerEspeces?.addEventListener("click", () => ajouterPaiementSurPage(MODE_ESPECES));
dom.btnPayerCarte?.addEventListener("click", () => ajouterPaiementSurPage(MODE_CARTE));
dom.btnPayerAirtel?.addEventListener("click", () => ajouterPaiementSurPage(MODE_AIRTEL));
dom.btnPayerMoov?.addEventListener("click", () => ajouterPaiementSurPage(MODE_MOOV));

dom.btnValider?.addEventListener("click", validerVenteSurPage);
dom.btnAnnuler?.addEventListener("click", annulerVenteSurPage);
dom.btnRendre?.addEventListener("click", rendreMonnaieSurPage);

dom.montantRenduInput?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    rendreMonnaieSurPage();
  }
});

dom.btnPayerAutreDevise?.addEventListener("click", () => {
  const { resteAPayer } = vm.getVente();
  if (dom.converterModal) {
    dom.converterModal.setMontantCaisse?.(resteAPayer);
  }
  dom.modalAutreDevise?.showModal();
});

dom.btnAnnulerPaiementDevise?.addEventListener("click", fermerModalDevise);
dom.btnValiderPaiementDevise?.addEventListener("click", ajouterPaiementAutreDeviseSurPage);

dom.modalAutreDevise?.addEventListener("close", () => dom.converterModal?.reset());

dom.tbodyPanier?.addEventListener("click", event => {
  const bouton = event.target.closest("button[data-action]");

  if (!bouton || !dom.tbodyPanier.contains(bouton)) return;

  const id = Number(bouton.dataset.id);
  const action = bouton.dataset.action;
  const vente = vm.getVente();

  if (action === ACTION_POT) {
    const ligne = vente.lignes.find(item => item.produit.id === id);

    if (ligne) {
      window.potCommun?.chargerProduit(ligne.produit.toDto(), { openDrawer: true });
    }

    return;
  }

  vente.modifierQuantite(id, action);
  afficherPanier();
});

dom.listePaiements?.addEventListener("click", event => {
  const bouton = event.target.closest(".btn-supprimer-paiement");

  if (!bouton || !dom.listePaiements.contains(bouton)) return;

  supprimerPaiementSurPage(Number(bouton.dataset.index));
});

dom.inputScan?.addEventListener("keydown", event => {
  if (event.key !== "Enter") return;

  event.preventDefault();
  void traiterCodeScan(dom.inputScan.value);
});

dom.montantPayeInput?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    ajouterPaiementSurPage(MODE_ESPECES);
  }
});

dom.btnRechercherProduit?.addEventListener("click", () => {
  productPicker.open({
    initialText: dom.inputScan?.value.trim() ?? "",
    onSelect: selectionnerCodeBarreDansScan
  });
});

document.addEventListener(EVENEMENT_POT_COMMUN_REPRENDRE, event => {
  void reprendreDepuisPotCommun(event.detail);
});

// =============================================================================
// 10. Initialisation
// =============================================================================
async function initialiserPageCaisse() {
  const devise = await vm.chargerDeviseCaisse();

  if (dom.converterModal) {
    dom.converterModal.defaultCurrency = devise;
  }

  afficherPanier();

  const repriseId = sessionStorage.getItem("reprendreVenteId");

  if (repriseId) {
    sessionStorage.removeItem("reprendreVenteId");
    await reprendreDepuisPotCommun({ venteId: Number(repriseId) });
  }
}

void initialiserPageCaisse();
