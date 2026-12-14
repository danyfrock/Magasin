/**
 * =============================================================================
 * CURRENCY CONVERTER (WEB COMPONENT)
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Constantes
 * 2. Classe CurrencyConverter (cycle de vie & chargement devises)
 * 3. Conversion, événement & préremplissage reste caisse
 * 4. Réinitialisation, lecture & enregistrement custom element
 * =============================================================================
 */

// =============================================================================
// 1. Constantes
// =============================================================================
const API_CAISSE_BASE = "/api/caisse";
const DEVISE_CAISSE_DEFAUT = "XOF";
const DEVISE_CLIENT_PREFEREE = "EUR";
const TEMPLATE_CONVERTISSEUR_ID = "currency-converter-template";
const EVENEMENT_DEVISE_CONVERTIE = "devise-convertie";

// =============================================================================
// 2. Classe CurrencyConverter (cycle de vie & chargement devises)
// =============================================================================
class CurrencyConverter extends HTMLElement {
  constructor() {
    super();
    this.apiBase = API_CAISSE_BASE;
    this.currencies = [];
    this.defaultCurrency = DEVISE_CAISSE_DEFAUT;
    this._lastDetail = null;
  }

  _el(selector) {
    return this.querySelector(selector);
  }

  connectedCallback() {
    const template = document.getElementById(TEMPLATE_CONVERTISSEUR_ID);
    if (template) {
      this.appendChild(template.content.cloneNode(true));
    } else {
      this.innerHTML = `
        <div class="card converter-card">
          <div class="converter-row">
            <div class="montant-group">
              <label for="montant">Montant reçu</label>
              <input type="number" id="montant" value="0" step="any" min="0">
            </div>
            <div class="montant-group">
              <label for="from">Devise client</label>
              <select id="from" class="theme-selector"></select>
            </div>
            <div class="montant-group">
              <label for="to">Devise caisse</label>
              <select id="to" class="theme-selector"></select>
            </div>
          </div>
          <div class="converter-result">
            <span>Équivalent caisse :</span>
            <strong id="result">—</strong>
          </div>
        </div>
      `;
    }

    this.querySelectorAll("input, select").forEach(el => {
      el.addEventListener("input", () => {
        void this.handleConvert();
      });
    });

    void this.initData();
  }

  async initData() {
    await Promise.all([
      this.fetchDeviseCaisse(),
      this.fetchCurrencies()
    ]);
  }

  async fetchDeviseCaisse() {
    try {
      const response = await fetch(`${this.apiBase}/devise`);
      if (!response.ok) throw new Error();
      const data = await response.json();
      this.defaultCurrency = data.deviseCaisse || DEVISE_CAISSE_DEFAUT;
    } catch {
      this.defaultCurrency = DEVISE_CAISSE_DEFAUT;
    }
  }

  async fetchCurrencies() {
    try {
      const response = await fetch(`${this.apiBase}/currencies`);
      if (!response.ok) throw new Error();
      this.currencies = await response.json();
      this.populateSelects();
      await this.handleConvert();
    } catch {
      const res = this._el("#result");
      if (res) res.textContent = "Erreur devises";
    }
  }

  populateSelects() {
    const fromSelect = this._el("#from");
    const toSelect = this._el("#to");
    if (!fromSelect || !toSelect) return;

    const options = this.currencies
      .map(c => `<option value="${c}">${c}</option>`)
      .join("");

    fromSelect.innerHTML = options;
    toSelect.innerHTML =
      `<option value="${this.defaultCurrency}">
        ${this.defaultCurrency}
      </option>`;
    toSelect.disabled = true;

    if (this.currencies.includes(DEVISE_CLIENT_PREFEREE)) {
      fromSelect.value = DEVISE_CLIENT_PREFEREE;
    } else if (this.currencies.length) {
      fromSelect.value = this.currencies[0];
    }
  }

  // ===========================================================================
  // 3. Conversion, événement & préremplissage reste caisse
  // ===========================================================================
  _arrondirMontantCible(valeur) {
    const parsed = parseFloat(valeur);
    return Number.isNaN(parsed) ? NaN : Math.floor(parsed);
  }

  async handleConvert() {
    const montantInput = this._el("#montant");
    const fromSelect = this._el("#from");
    const toSelect = this._el("#to");
    const resultEl = this._el("#result");

    if (!montantInput || !fromSelect || !toSelect || !resultEl) return;

    const montant = parseFloat(montantInput.value);
    const from = fromSelect.value;
    const to = toSelect.value;

    if (isNaN(montant) || montant <= 0 || !from || !to) {
      resultEl.textContent = "—";
      this._lastDetail = null;
      return;
    }

    if (from === to) {
      const arrondi = this._arrondirMontantCible(montant);
      if (isNaN(arrondi)) return;
      resultEl.textContent = `${arrondi} ${to}`;
      this._dispatch(arrondi, from, to, montant);
      return;
    }

    try {
      resultEl.textContent = "...";
      const response = await fetch(
        `${this.apiBase}/convertir?montant=${montant}&from=${from}&to=${to}`
      );
      if (!response.ok) throw new Error("HTTP " + response.status);

      const data = await response.json();

      const montantCible = data.montantCible ?? data.resultat ?? data.result ?? data.amount;
      const arrondi = this._arrondirMontantCible(montantCible);

      if (isNaN(arrondi)) throw new Error("Montant invalide");

      resultEl.textContent = `${arrondi} ${to}`;
      this._dispatch(arrondi, from, to, montant);
    } catch (err) {
      console.error("Conversion error:", err);
      resultEl.textContent = "Erreur conversion";
      this._lastDetail = null;
    }
  }

  _dispatch(montantConverti, deviseSource, deviseCaisse, montantOriginal) {
    this._lastDetail = {
      montant: montantConverti,
      devise: deviseSource,
      deviseCaisse,
      montantOriginal
    };

    this.dispatchEvent(new CustomEvent(EVENEMENT_DEVISE_CONVERTIE, {
      detail: this._lastDetail,
      bubbles: true,
      composed: true
    }));
  }

  async setMontantCaisse(resteCaisse) {
    const montantInput = this._el("#montant");
    const fromSelect = this._el("#from");
    const toSelect = this._el("#to");
    const resultEl = this._el("#result");

    if (!montantInput || !fromSelect || !toSelect) return;

    const reste = Math.max(0, Number(resteCaisse) || 0);
    if (toSelect && this.currencies.includes(this.defaultCurrency)) {
      toSelect.value = this.defaultCurrency;
    }

    const from = fromSelect.value;
    const to = toSelect.value;

    if (reste <= 0 || !from || !to) {
      montantInput.value = "0";
      this._lastDetail = null;
      await this.handleConvert();
      return;
    }

    if (from === to) {
      montantInput.value = String(reste);
      await this.handleConvert();
      return;
    }

    try {
      if (resultEl) resultEl.textContent = "...";
      const response = await fetch(
        `${this.apiBase}/convertir?montant=1&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      );
      if (!response.ok) throw new Error("HTTP " + response.status);

      const data = await response.json();
      const tauxUnitaire = parseFloat(
        data.montantCible ?? data.resultat ?? data.result ?? data.amount
      );

      if (Number.isNaN(tauxUnitaire) || tauxUnitaire <= 0) {
        throw new Error("Taux unitaire invalide");
      }

      const montantEtranger = Math.ceil(reste / tauxUnitaire);
      montantInput.value = String(montantEtranger);
      await this.handleConvert();
    } catch (err) {
      console.error("Erreur préremplissage reste caisse:", err);
      montantInput.value = "0";
      await this.handleConvert();
    }
  }

  // ===========================================================================
  // 4. Réinitialisation, lecture & enregistrement custom element
  // ===========================================================================
  reset() {
    const montantInput = this._el("#montant");
    if (montantInput) montantInput.value = "0";
    this._lastDetail = null;
    void this.handleConvert();
  }

  getLastConversion() {
    return this._lastDetail;
  }
}

// =============================================================================
// 4. Réinitialisation, lecture & enregistrement custom element
// =============================================================================
customElements.define("currency-converter", CurrencyConverter);
