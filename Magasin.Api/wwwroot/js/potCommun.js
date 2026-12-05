import { createPotCommunVM } from "./viewModel/potCommunVM.js";

class PotCommun {
  constructor({ getCurrentUserId, onReprendre } = {}) {
    this.onReprendre = onReprendre;
    this.vm = createPotCommunVM({ getCurrentUserId });

    this.toggleBtn = document.getElementById("pot-commun-toggle");
    this.closeBtn = document.getElementById("pot-commun-close");
    this.drawer = document.getElementById("pot-commun-drawer");
    this.badge = document.getElementById("pot-commun-badge");
    this.form = document.getElementById("pot-commun-form");
    this.input = document.getElementById("pot-commun-message");
    this.attachmentBox = document.getElementById("pot-commun-attachment");
    this.targetPreview = document.getElementById("pot-commun-target-preview");
    this.clearTargetBtn = document.getElementById("pot-commun-clear-target");
    this.listEl = document.getElementById("pot-commun-list");
    this.statusEl = document.getElementById("pot-commun-status");

    this.bindEvents();
    void this.refresh();
  }

  bindEvents() {
    this.toggleBtn?.addEventListener("click", () => this.toggle());
    this.closeBtn?.addEventListener("click", () => this.close());
    this.clearTargetBtn?.addEventListener("click", () => this.retirerPieceJointe());
    this.form?.addEventListener("submit", event => {
      void this.handleSubmit(event);
    });
    this.input?.addEventListener("keydown", event => {
      void this.handleInputKeydown(event);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && this.drawer && !this.drawer.hidden) {
        this.close();
      }
    });
  }

  open() {
    if (!this.drawer || !this.toggleBtn) return;

    this.drawer.hidden = false;
    this.drawer.setAttribute("aria-hidden", "false");
    this.toggleBtn.setAttribute("aria-expanded", "true");
    void this.refresh();
    this.input?.focus();
  }

  close() {
    if (!this.drawer || !this.toggleBtn) return;

    this.drawer.hidden = true;
    this.drawer.setAttribute("aria-hidden", "true");
    this.toggleBtn.setAttribute("aria-expanded", "false");
  }

  toggle() {
    if (!this.drawer) return;
    this.drawer.hidden ? this.open() : this.close();
  }

  clear() {
    this.vm.clear();
    if (this.input) this.input.value = "";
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
    if (!this.attachmentBox || !this.targetPreview) return;

    const libelle = this.vm.getLibellePieceJointe();
    if (!libelle) {
      this.attachmentBox.hidden = true;
      this.targetPreview.textContent = "";
      return;
    }

    this.attachmentBox.hidden = false;
    this.targetPreview.textContent = libelle;
  }

  async handleInputKeydown(event) {
    if (event.key !== "Enter") return;

    const texte = this.input?.value.trim() ?? "";
    if (!this.vm.estCodeBarreCandidat(texte) || this.vm.aVenteActiveOuJointe()) return;

    event.preventDefault();
    const resultat = await this.vm.tenterJointureCodeBarre(texte);
    if (!resultat.handled) return;

    if (this.input) this.input.value = "";
    this.rafraichirPieceJointe();
    this.open();
    this.afficherStatut(resultat.statusMessage);
  }

  async handleSubmit(event) {
    event.preventDefault();

    const submitButton = this.form?.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;

    try {
      const texte = this.input?.value ?? "";
      const resultat = await this.vm.envoyerMessage(texte);

      if (resultat.ignored) return;

      if (resultat.clearInput && this.input) {
        this.input.value = "";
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
    if (!this.badge) return;
    this.badge.textContent = String(count);
    this.badge.hidden = count === 0;
  }

  renderList(items) {
    if (!this.listEl) return;
    this.listEl.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "text-muted text-center";
      empty.textContent = "Aucun message dans le pot commun.";
      this.listEl.append(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const item of items) {
      fragment.append(this.renderItem(item));
    }
    this.listEl.append(fragment);
  }

  renderItem(item) {
    const card = document.createElement("article");
    card.className = "card pot-commun-item";

    const meta = document.createElement("div");
    meta.className = "pot-commun-item-meta";

    const author = document.createElement("strong");
    author.textContent = item.auteur;

    const time = document.createElement("span");
    time.textContent = item.dateCreation ? ` • ${this.formatTime(item.dateCreation)}` : "";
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
      const totalText = item.venteTotal != null ? ` — ${item.venteTotal.toLocaleString()}` : "";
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

  handleReprendre(item) {
    const payload = this.vm.construirePayloadReprendre(item);

    if (payload.venteId && !document.getElementById("validerVente")) {
      sessionStorage.setItem("reprendreVenteId", String(payload.venteId));
      this.close();
      window.location.href = "/pages/vente.html";
      return;
    }

    this.onReprendre?.(payload);
    document.dispatchEvent(new CustomEvent("pot-commun:reprendre", { detail: payload }));
    this.close();
  }

  afficherStatut(message, erreur = false) {
    if (!this.statusEl) return;
    this.statusEl.textContent = message;
    this.statusEl.classList.toggle("is-error", erreur);
  }

  formatTime(dateString) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
}

window.PotCommun = PotCommun;