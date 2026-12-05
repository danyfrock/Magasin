import { imprimerTicketCaisse } from "../ticket.js";
import { createProductPicker } from "../product-picker.js";
import { createCaisseVM } from "../viewModel/caisseVM.js";
import {
  ACTION_PLUS,
  ACTION_MOINS,
  ACTION_SUPPRIMER,
  MODE_ESPECES,
  MODE_CARTE,
  MODE_AIRTEL,
  MODE_MOOV
} from "../model/venteModel.js";

const ACTION_POT = "pot";
const getElement = id => document.getElementById(id);

// --- Éléments DOM ---
const montantPayeInput = getElement("montantPaye");
const montantRenduInput = getElement("montantRendu");
const listePaiements = getElement("paiements-effectues");
const tbodyPanier = getElement("panier");
const totalElement = getElement("total");
const dejaPayeElement = getElement("dejaPaye");
const resteAPayerElement = getElement("resteAPayer");
const ligneARendreElement = getElement("ligneARendre");
const aRendreElement = getElement("aRendre");
const btnValider = getElement("validerVente");
const btnAnnuler = getElement("annulerVente");
const inputScan = getElement("scan");
const btnRechercherProduit = getElement("btnRechercherProduit");
const modalAutreDevise = getElement("modalAutreDevise");
const converterModal = getElement("converterModal");
const btnRendre = getElement("btnRendre");

const vm = createCaisseVM();
const productPicker = createProductPicker({
  mode: "modal",
  htmlUrl: "../components/product-picker.html"
});

function lireMontantRenduSaisi() {
  return Number(montantRenduInput?.value) || 0;
}

function formaterLibellePaiement(paiement) {
  const devise = vm.getDevise();
  const estRendu = Number(paiement.montant) < 0;
  const prefixe = estRendu
    ? `RENDU ${String(paiement.mode).toUpperCase()}`
    : String(paiement.mode).toUpperCase();

  const libelle = `${prefixe} : ${vm.formatMontant(paiement.montant)}`;

  if (paiement.devise && paiement.devise !== devise) {
    return `${libelle} (${paiement.montantOriginal} ${paiement.devise})`;
  }

  return libelle;
}

function afficherListePaiements() {
  const vente = vm.getVente();
  listePaiements.replaceChildren();

  if (vente.paiements.length === 0) {
    const message = document.createElement("em");
    message.textContent = "Aucun paiement";
    listePaiements.append(message);
    return;
  }

  const fragment = document.createDocumentFragment();

  vente.paiements.forEach((paiement, index) => {
    const ligne = document.createElement("div");
    const libelle = document.createElement("span");
    const bouton = document.createElement("button");

    libelle.textContent = formaterLibellePaiement(paiement);
    bouton.type = "button";
    bouton.className = "btn-supprimer-paiement";
    bouton.dataset.index = String(index);
    bouton.textContent = "✕";

    ligne.append(libelle, bouton);
    fragment.append(ligne);
  });

  listePaiements.append(fragment);
}

function mettreAJourAffichagePaiement() {
  const vente = vm.getVente();
  const total = vente.total;
  const paye = vente.totalPaye;
  const reste = vente.resteAPayer;
  const aRendre = vente.aRendre;

  totalElement.textContent = vm.formatMontant(total);
  dejaPayeElement.textContent = vm.formatMontant(paye);
  resteAPayerElement.textContent = vm.formatMontant(reste);
  resteAPayerElement.style.color = reste === 0 ? "green" : "orange";

  if (aRendre > 0) {
    aRendreElement.textContent = vm.formatMontant(aRendre);
    ligneARendreElement.style.display = "block";
  } else {
    ligneARendreElement.style.display = "none";
  }

  afficherListePaiements();
  btnValider.disabled = !(vente.lignes.length > 0 && reste === 0 && aRendre === 0);
  vm.synchroniserPotCommun();
}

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

function afficherPanier() {
  const vente = vm.getVente();
  tbodyPanier.replaceChildren();
  const fragment = document.createDocumentFragment();

  vente.lignes.forEach(ligne => {
    const tr = document.createElement("tr");
    const tdNom = document.createElement("td");
    const tdPrix = document.createElement("td");
    const tdActions = document.createElement("td");
    const spanQuantite = document.createElement("span");

    tdNom.textContent = ligne.produit.nom;
    tdPrix.textContent = vm.formatMontant(ligne.produit.prix);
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

  tbodyPanier.append(fragment);
  mettreAJourAffichagePaiement();
}

function ajouterProduitSurPage(produit) {
  vm.getVente().ajouterProduit(produit);
  afficherPanier();
}

async function traiterCodeScan(code) {
  const codeNormalise = String(code ?? "").trim();
  if (!codeNormalise) return;

  inputScan.value = "";

  try {
    const produit = await vm.chargerProduit(codeNormalise);
    if (!produit) {
      alert("Produit inconnu");
      return;
    }
    ajouterProduitSurPage(produit);
  } catch {
    alert("Produit inconnu ou erreur serveur");
  }
}

function selectionnerCodeBarreDansScan(codeBarre) {
  if (!codeBarre || !inputScan) return;
  inputScan.value = codeBarre;
  inputScan.focus();
  void traiterCodeScan(codeBarre);
}

function ajouterPaiementSurPage(mode) {
  const vente = vm.getVente();
  let montant = Number(montantPayeInput.value);

  if (!montant || montant <= 0) {
    montant = Math.max(0, vente.total - vente.totalPaye);
  }
  if (montant <= 0) return;

  vente.ajouterPaiement(mode, montant, vm.getDevise(), montant);
  montantPayeInput.value = "";
  mettreAJourAffichagePaiement();
  montantPayeInput.focus();
}

function rendreMonnaieSurPage() {
  const montant = lireMontantRenduSaisi();
  if (montant <= 0) return;

  vm.getVente().ajouterPaiement(MODE_ESPECES, -montant, vm.getDevise(), -montant);
  montantRenduInput.value = "";
  mettreAJourAffichagePaiement();
  montantRenduInput.focus();
}

function fermerModalDevise() {
  modalAutreDevise?.close();
  converterModal?.reset();
}

function ajouterPaiementAutreDeviseSurPage() {
  const conversion = converterModal?.getLastConversion();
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

function supprimerPaiementSurPage(index) {
  if (!Number.isInteger(index) || index < 0) return;
  vm.getVente().supprimerPaiement(index);
  mettreAJourAffichagePaiement();
}

function construireMessageValidation(vente, payes, rendu) {
  let message = `Vente validée\nTotal : ${vm.formatMontant(vente.total)}\n`;

  payes.forEach(paiement => {
    message += `• ${formaterLibellePaiement(paiement)}\n`;
  });

  if (rendu > 0) {
    message += `\ntotal rendu = : ${vm.formatMontant(rendu)}`;
  }

  return message;
}

function reinitialiserPageCaisse() {
  vm.reinitialiser();
  montantPayeInput.value = "";
  montantRenduInput.value = "";
  afficherPanier();
  window.potCommun?.clear();
  inputScan.focus();
}

async function validerVenteSurPage() {
  const renduEnCours = lireMontantRenduSaisi();
  if (renduEnCours > 0) {
    alert("Tu as saisi un montant à rendre sans cliquer sur « Rendre » (ou efface le champ).");
    montantRenduInput?.focus();
    return;
  }

  const vente = vm.getVente();
  if (vente.lignes.length === 0) {
    alert("Panier vide");
    return;
  }

  if (vente.totalPaye < vente.total) {
    alert(`Il reste ${vm.formatMontant(vente.total - vente.totalPaye)}`);
    return;
  }

  const payes = vente.paiements.filter(p => Number(p.montant) > 0);
  const rendu = vente.totalRendu;

  try {
    await vm.enregistrerVente(true, renduEnCours);

    if (document.getElementById("imprimerTicketAuto")?.checked) {
      imprimerTicketCaisse(vente.toTicketData(vm.formatMontant));
    }

    alert(construireMessageValidation(vente, payes, rendu));
    reinitialiserPageCaisse();
  } catch {
    alert("Erreur lors de la validation de la vente.");
  }
}

function annulerVenteSurPage() {
  const vente = vm.getVente();
  if (vente.lignes.length === 0 && vente.paiements.length === 0) return;
  if (confirm("Annuler la vente ?")) {
    reinitialiserPageCaisse();
  }
}

async function reprendreDepuisPotCommun(detail = {}) {
  const { venteId, produitId } = detail;

  if (venteId) {
    try {
      const vente = await vm.chargerVente(venteId);
      if (!vente) {
        alert("Vente introuvable");
        return;
      }
      vm.setVente(vente);
      if (montantRenduInput) {
        montantRenduInput.value = vente.rendu ? String(vente.rendu) : "";
      }
      afficherPanier();
    } catch {
      alert("Impossible de reprendre la vente.");
    }
    return;
  }

  if (produitId) {
    try {
      const produit = await vm.chargerProduitParId(produitId);
      if (!produit) {
        alert("Produit introuvable");
        return;
      }
      ajouterProduitSurPage(produit);
    } catch {
      alert("Impossible de reprendre le produit.");
    }
  }
}

// --- Événements ---
getElement("payerEspeces").addEventListener("click", () => ajouterPaiementSurPage(MODE_ESPECES));
getElement("payerCarte").addEventListener("click", () => ajouterPaiementSurPage(MODE_CARTE));
getElement("payerAirtel").addEventListener("click", () => ajouterPaiementSurPage(MODE_AIRTEL));
getElement("payerMoov").addEventListener("click", () => ajouterPaiementSurPage(MODE_MOOV));
btnValider.addEventListener("click", validerVenteSurPage);
btnAnnuler.addEventListener("click", annulerVenteSurPage);
btnRendre?.addEventListener("click", rendreMonnaieSurPage);

montantRenduInput?.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    rendreMonnaieSurPage();
  }
});

getElement("payerAutreDevise").addEventListener("click", () => {
  const { resteAPayer } = vm.getVente();
  converterModal?.setMontantCaisse?.(resteAPayer);
  modalAutreDevise.showModal();
});

getElement("annulerPaiementDevise").addEventListener("click", fermerModalDevise);
getElement("validerPaiementDevise").addEventListener("click", ajouterPaiementAutreDeviseSurPage);
modalAutreDevise.addEventListener("close", () => converterModal?.reset());

tbodyPanier.addEventListener("click", event => {
  const bouton = event.target.closest("button[data-action]");
  if (!bouton || !tbodyPanier.contains(bouton)) return;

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

listePaiements.addEventListener("click", event => {
  const bouton = event.target.closest(".btn-supprimer-paiement");
  if (!bouton || !listePaiements.contains(bouton)) return;
  supprimerPaiementSurPage(Number(bouton.dataset.index));
});

inputScan.addEventListener("keydown", event => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  void traiterCodeScan(inputScan.value);
});

montantPayeInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    ajouterPaiementSurPage(MODE_ESPECES);
  }
});

btnRechercherProduit?.addEventListener("click", () => {
  productPicker.open({
    initialText: inputScan?.value.trim() ?? "",
    onSelect: selectionnerCodeBarreDansScan
  });
});

document.addEventListener("pot-commun:reprendre", event => {
  void reprendreDepuisPotCommun(event.detail);
});

async function initialiserPageCaisse() {
  const devise = await vm.chargerDeviseCaisse();
  if (converterModal) converterModal.defaultCurrency = devise;
  afficherPanier();

  const repriseId = sessionStorage.getItem("reprendreVenteId");
  if (repriseId) {
    sessionStorage.removeItem("reprendreVenteId");
    await reprendreDepuisPotCommun({ venteId: Number(repriseId) });
  }
}

void initialiserPageCaisse();