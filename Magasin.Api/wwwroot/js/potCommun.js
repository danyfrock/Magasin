/**
 * =============================================================================
 * POT COMMUN (DRAWER PARTAGÉ)
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes
 * 3. Classe PotCommun (cycle de vie, tiroir & pièces jointes)
 * 4. Saisie, envoi & rendu de la liste
 * 5. Reprise, statut, formatage & exposition globale
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createPotCommunVM } from "./viewModel/potCommunVM.js";

// =============================================================================
// 2. Constantes
// =============================================================================
const CLE_REPRENDRE_VENTE_ID = "reprendreVenteId";
const URL_PAGE_VENTE = "/pages/vente.html";
const SELECTEUR_BOUTON_VALIDER_VENTE = "validerVente";
const SELECTEUR_BOUTON_SUBMIT = 'button[type="submit"]';
const TOUCHE_ENTREE = "Enter";
const TOUCHE_ECHAP = "Escape";

// =============================================================================
// 3. Classe PotCommun (cycle de vie, tiroir & pièces jointes)
// =============================================================================
class PotCommun {
  constructor({ getCurrentUserId, onReprendre } = {}) {
    this.onReprendre = onReprendre;
    this.vm = createPotCommunVM({ getCurrentUserId });

    this.dom = {
      toggleBtn:     document.getElementById("pot-commun-toggle"),
      closeBtn:      document.getElementById("pot-commun-close"),
      drawer:        document.getElementById("pot-commun-drawer"),
      badge:         document.getElementById("pot-commun-badge"),
      form:          document.getElementById("pot-commun-form"),
      input:         document.getElementById("pot-commun-message"),
      attachmentBox: document.getElementById("pot-commun-attachment"),
      targetPreview: document.getElementById("pot-commun-target-preview"),
      clearTargetBtn: document.getElementById("pot-commun-clear-target"),
      listEl:        document.getElementById("pot-commun-list"),
      statusEl:      document.getElementById("pot-commun-status"),
    };

    this.bindEvents();
    void this.refresh();
  }

  bindEvents() {
    this.dom.toggleBtn?.addEventListener("click", () => this.toggle());
    this.dom.closeBtn?.addEventListener("click", () => this.close());
    this.dom.clearTargetBtn?.addEventListener("click", () => this.retirerPieceJointe());

    this.dom.form?.addEventListener("submit", event => {
      void this.handleSubmit(event);
    });

    this.dom.input?.addEventListener("keydown", event => {
      void this.handleInputKeydown(event);
    });

    document.addEventListener("keydown", event => {
      if (event.key === TOUCHE_ECHAP && this.dom.drawer && !this.dom.drawer.hidden) {
        this.close();
      }
    });
  }

  open() {
    if (!this.dom.drawer) return;
    this.dom.drawer.hidden = false;
    this.dom.drawer.setAttribute("aria-hidden", "false");
    this.dom.toggleBtn?.setAttribute("aria-expanded", "true");
    void this.refresh();
    this.dom.input?.focus();
  }

  close() {
    if (!this.dom.drawer) return;
    this.dom.drawer.hidden = true;
    this.dom.drawer.setAttribute("aria-hidden", "true");
    this.dom.toggleBtn?.setAttribute("aria-expanded", "false");
  }

  toggle() {
    if (!this.dom.drawer) return;
    this.dom.drawer.hidden ? this.open() : this.close();
  }

  clear() {
    this.vm.clear();
    if (this.dom.input) this.dom.input.value = "";
    this.rafraichirPieceJointe();
  }

  retirerPieceJointe() {
    this.vm.retirerPieceJointe();
    this.rafraichirPieceJointe();
  }

  chargerProduit(produit, { openDrawer = true } = {}) {
    const ajoute = this.vm.chargerProduit(produit);
    if (!ajoute) return;

    this.rafraichirPieceJointe();
    if (openDrawer) this.open();
  }

  chargerVente(venteDto, { openDrawer = false, label = null } = {}) {
    this.vm.chargerVente(venteDto, label);
    this.rafraichirPieceJointe();
    if (openDrawer) this.open();
  }

  rafraichirPieceJointe() {
    const libelle = this.vm.getLibellePieceJointe();
    if (!this.dom.attachmentBox || !this.dom.targetPreview) return;

    if (!libelle) {
      this.dom.attachmentBox.hidden = true;
      this.dom.targetPreview.textContent = "";
      return;
    }

    this.dom.attachmentBox.hidden = false;
    this.dom.targetPreview.textContent = libelle;
  }

  // ===========================================================================
  // 4. Saisie, envoi & rendu de la liste
  // ===========================================================================
  async handleInputKeydown(event) {
    if (event.key !== TOUCHE_ENTREE) return;

    const texte = this.dom.input?.value.trim() ?? "";

    if (!this.vm.estCodeBarreCandidat(texte) || this.vm.aVenteActiveOuJointe()) {
      return;
    }

    event.preventDefault();

    const resultat = await this.vm.tenterJointureCodeBarre(texte);
    if (!resultat.handled) return;

    if (this.dom.input) this.dom.input.value = "";
    this.rafraichirPieceJointe();
    this.open();
    this.afficherStatut(resultat.statusMessage);
  }

  async handleSubmit(event) {
    event.preventDefault();

    const submitButton = this.dom.form?.querySelector(SELECTEUR_BOUTON_SUBMIT);
    if (submitButton) submitButton.disabled = true;

    try {
      const texte = this.dom.input?.value ?? "";
      const resultat = await this.vm.envoyerMessage(texte);

      if (resultat.ignored) return;

      if (resultat.clearInput && this.dom.input) {
        this.dom.input.value = "";
      }

      if (resultat.jointProduitAuto) {
        this.rafraichirPieceJointe();
        this.open();
        this.afficherStatut(resultat.statusMessage);
        return;
      }

      if (!resultat.ok) {
        this.afficherStatut(resultat.errorMessage, true);
        return;
      }

      this.rafraichirPieceJointe();
      this.afficherStatut(resultat.statusMessage);
      await this.refresh();
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }

  async refresh() {
    const resultat = await this.vm.chargerMessages();

    if (resultat.skipped) return;

    if (!resultat.ok) {
      this.afficherStatut(resultat.errorMessage, true);
      return;
    }

    this.afficherStatut("");
    this.renderBadge(resultat.items.length);
    this.renderList(resultat.items);
  }

  renderBadge(count) {
    if (!this.dom.badge) return;
    this.dom.badge.textContent = String(count);
    this.dom.badge.hidden = count === 0;
  }

  renderList(items) {
    if (!this.dom.listEl) return;
    this.dom.listEl.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "text-muted text-center";
      empty.textContent = "Aucun message dans le pot commun.";
      this.dom.listEl.append(empty);
      return;
    }

    const fragment = document.createDocumentFragment();

    for (const item of items) {
      fragment.append(this.renderItem(item));
    }

    this.dom.listEl.append(fragment);
  }

  renderItem(item) {
    const card = document.createElement("article");
    card.className = "card pot-commun-item";

    const meta = document.createElement("div");
    meta.className = "pot-commun-item-meta";

    const author = document.createElement("strong");
    author.textContent = item.auteur;

    const time = document.createElement("span");
    time.textContent = item.dateCreation
      ? ` • ${this.formatTime(item.dateCreation)}`
      : "";

    meta.append(author, time);
    card.append(meta);

    if (item.message) {
      const message = document.createElement("p");
      message.className = "pot-commun-item-commentaire";
      message.textContent = item.message;
      card.append(message);
    }

    if (item.produitId) {
      const target = document.createElement("div");
      target.className = "pot-commun-cible";
      target.textContent = item.produitNom
        ? `Produit : ${item.produitNom}`
        : `Produit #${item.produitId}`;
      card.append(target);
    }

    if (item.venteId) {
      const target = document.createElement("div");
      target.className = "pot-commun-cible";

      const totalText = item.venteTotal != null
        ? ` — ${item.venteTotal.toLocaleString()}`
        : "";

      target.textContent = `Vente #${item.venteId}${totalText}`;
      card.append(target);
    }

    if (item.produitId || item.venteId) {
      const actions = document.createElement("div");
      actions.className = "pot-commun-item-actions";

      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn-primary";
      button.textContent = "Reprendre";
      button.addEventListener("click", () => this.handleReprendre(item));

      actions.append(button);
      card.append(actions);
    }

    return card;
  }

  // ===========================================================================
  // 5. Reprise, statut, formatage & exposition globale
  // ===========================================================================
  handleReprendre(item) {
    const payload = this.vm.construirePayloadReprendre(item);

    if (payload.venteId && !document.getElementById(SELECTEUR_BOUTON_VALIDER_VENTE)) {
      sessionStorage.setItem(CLE_REPRENDRE_VENTE_ID, String(payload.venteId));
      this.close();
      window.location.href = URL_PAGE_VENTE;
      return;
    }

    if (typeof this.onReprendre === "function") {
      this.onReprendre(payload);
    }
    this.close();
  }

  afficherStatut(message, erreur = false) {
    if (!this.dom.statusEl) return;
    this.dom.statusEl.textContent = message;
    this.dom.statusEl.classList.toggle("is-error", erreur);
  }

  formatTime(dateString) {
    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }
}

window.PotCommun = PotCommun;
