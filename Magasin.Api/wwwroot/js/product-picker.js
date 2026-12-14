/**
 * =============================================================================
 * PRODUCT PICKER (SÉLECTEUR DE PRODUIT)
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Imports
 * 2. Constantes & helpers utilitaires
 * 3. Fabrique createProductPicker (montage, recherche & rendu)
 * 4. Ouverture, fermeture & événements
 * =============================================================================
 */

// =============================================================================
// 1. Imports
// =============================================================================
import { createProduitModel } from "./model/produitModel.js";

// =============================================================================
// 2. Constantes & helpers utilitaires
// =============================================================================
const ID_PICKER_MODAL = "product-picker-modal";
const MODE_DEFAUT = "modal";
const CLASSE_DRAWER = "picker-drawer";
const CLASSE_VISIBLE = "visible";
const URL_PICKER_HTML_DEFAUT = "./product-picker.html";
const URL_RECHERCHE_DEFAUT = "/api/produits/search";
const URL_RECHERCHE_INTELLIGENTE_DEFAUT = "/api/produits/smart-search";
const TOP_N_DEFAUT = 5;
const TOUCHE_ENTREE = "Enter";

const pick = (obj, ...keys) => {
  for (const k of keys) {
    if (obj?.[k] !== undefined && obj?.[k] !== null) return obj[k];
  }
  return undefined;
};

// =============================================================================
// 3. Fabrique createProductPicker (montage, recherche & rendu)
// =============================================================================
export function createProductPicker({
  onSelect,
  mode = MODE_DEFAUT,
  htmlUrl = URL_PICKER_HTML_DEFAUT,
  searchUrl = URL_RECHERCHE_DEFAUT,
  smartSearchUrl = URL_RECHERCHE_INTELLIGENTE_DEFAUT,
  topN = TOP_N_DEFAUT,
  devise = "",
  formatPrix = null
} = {}) {
  let root = document.getElementById(ID_PICKER_MODAL);
  let activeCallback = typeof onSelect === "function" ? onSelect : null;
  let wired = false;
  let dom = null;

  function formaterPrixProduit(prix) {
    if (typeof formatPrix === "function") {
      return formatPrix(prix);
    }
    return devise ? `${prix} ${devise}` : `${prix}`;
  }

  function getElements() {
    if (dom) return dom;
    dom = {
      s1:       root.querySelector("[data-picker-s1]"),
      s2:       root.querySelector("[data-picker-s2]"),
      b1:       root.querySelector("[data-picker-b1]"),
      closeBtn: root.querySelector("[data-picker-close]"),
      listEl:   root.querySelector("[data-picker-list]"),
    };
    return dom;
  }

  async function ensureMounted() {
    if (!root) {
      const resp = await fetch(htmlUrl);
      if (!resp.ok) {
        throw new Error(`Impossible de charger ${htmlUrl} (${resp.status})`);
      }
      const html = await resp.text();
      const parsed = new DOMParser().parseFromString(html.trim(), "text/html");
      root = parsed.body.firstElementChild;
      if (root) {
        document.body.appendChild(root);
      }
    }

    if (!root) return;

    root.classList.toggle(CLASSE_DRAWER, mode === "drawer");
    getElements();

    if (!wired) {
      wireEvents();
      wired = true;
    }
  }

  function setMessage(text) {
    const { listEl } = getElements();
    if (!listEl) return;

    const div = document.createElement("div");
    div.className = "picker-empty";
    div.textContent = text;
    listEl.replaceChildren(div);
  }

  function resolveImageSrc(rawProduit, modeleProduit) {
    const imageSource = modeleProduit.image ?? pick(rawProduit, "image", "Image");
    const resp = pick(imageSource, "imageResponse", "ImageResponse");
    const path = pick(resp, "imagePath", "ImagePath");

    if (!path) return "";
    if (/^(https?:\/\/|data:|blob:)/i.test(path)) return path;
    return `/${String(path).replace(/^\/+/, "")}`;
  }

  function renderItems(items) {
    const { listEl } = getElements();
    if (!listEl) return;

    if (!Array.isArray(items) || items.length === 0) {
      setMessage("Aucun produit trouvé.");
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const raw of items) {
      const modele = createProduitModel(raw);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "picker-item";

      const img = document.createElement("img");
      img.src = resolveImageSrc(raw, modele);
      img.alt = modele.nom;

      const nom = document.createElement("span");
      nom.className = "picker-item-nom";
      nom.textContent = modele.nom;

      const prix = document.createElement("span");
      prix.className = "picker-item-prix";
      prix.textContent = formaterPrixProduit(modele.prix);

      btn.append(img, nom, prix);
      btn.addEventListener("click", () => {
        const code = modele.codeBarre ?? "";
        close();
        activeCallback?.(code, raw);
      });

      fragment.append(btn);
    }

    listEl.replaceChildren(fragment);
  }

  async function runSearch() {
    const { s1, s2 } = getElements();
    const texte = s1?.value.trim() ?? "";
    const texteIntelligent = s2?.value.trim() ?? "";

    if (!texte && !texteIntelligent) {
      setMessage("Saisis un critère de recherche.");
      return;
    }

    setMessage("Recherche en cours...");

    try {
      const url = texteIntelligent
        ? `${smartSearchUrl}?texte=${encodeURIComponent(texte)}&texteIntelligent=${encodeURIComponent(texteIntelligent)}&topN=${topN}`
        : `${searchUrl}?texte=${encodeURIComponent(texte)}`;

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      renderItems(data);
    } catch {
      setMessage("Erreur lors de la recherche.");
    }
  }

  // ===========================================================================
  // 4. Ouverture, fermeture & événements
  // ===========================================================================
  function wireEvents() {
    const { s1, s2, b1, closeBtn } = getElements();
    const onEnter = event => {
      if (event.key === TOUCHE_ENTREE) void runSearch();
    };

    b1?.addEventListener("click", () => {
      void runSearch();
    });
    s1?.addEventListener("keydown", onEnter);
    s2?.addEventListener("keydown", onEnter);
    closeBtn?.addEventListener("click", close);
    root?.addEventListener("click", event => {
      if (event.target === root) close();
    });
  }

  function close() {
    if (!root) return;
    root.classList.remove(CLASSE_VISIBLE);
    root.setAttribute("aria-hidden", "true");
  }

  async function open({ onSelect: nextOnSelect, initialText = "" } = {}) {
    if (typeof nextOnSelect === "function") {
      activeCallback = nextOnSelect;
    }

    await ensureMounted();
    if (!root) return;

    const { s1, s2, listEl } = getElements();

    if (s1) s1.value = initialText;
    if (s2) s2.value = "";
    listEl?.replaceChildren();
    root.classList.add(CLASSE_VISIBLE);
    root.setAttribute("aria-hidden", "false");
    s1?.focus();

    if (initialText.trim()) {
      await runSearch();
    }
  }

  return { open, close };
}
