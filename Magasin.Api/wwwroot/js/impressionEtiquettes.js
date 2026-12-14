/**
 * =============================================================================
 * IMPRESSION PLANCHE D'ÉTIQUETTES
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Constantes
 * 2. Échappement HTML & construction des étiquettes
 * 3. Ouverture fenêtre & impression
 * =============================================================================
 */

// =============================================================================
// 1. Constantes
// =============================================================================
const TITRE_PAGE_DEFAUT = "Étiquettes";
const ALT_CODE_BARRE_DEFAUT = "Code-barres";
const OPTIONS_FENETRE_IMPRESSION = "width=900,height=700";
const DELAI_IMPRESSION_MS = 50;

// =============================================================================
// 2. Échappement HTML & construction des étiquettes
// =============================================================================
function echapperHtml(valeur) {
  return String(valeur ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function construireCartesHtml(liste) {
  return liste.map(item => {
    const titre = echapperHtml(item.titre ?? "");
    const alt = echapperHtml(item.codeBarre || item.titre || ALT_CODE_BARRE_DEFAUT);
    const imgHtml = item.scannableCodebarre
      ? `<img src="data:image/png;base64,${item.scannableCodebarre}" alt="${alt}">`
      : "";

    return `
      <div class="etiquette">
        <div class="etiquette-titre">${titre}</div>
        ${imgHtml}
      </div>
    `;
  }).join("");
}

function construireDocumentImpression(titrePage, cartesHtml) {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>${titrePage}</title>
  <style>
    @page { size: A4; margin: 5mm 7mm; }
    body { margin: 0; font-family: sans-serif; }
    .grille-etiquettes {
      display: grid;
      grid-template-columns: repeat(3, 63.5mm);
      gap: 2mm 2.5mm;
      width: 196mm;
    }
    .etiquette {
      width: 63.5mm;
      height: 38.1mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 3mm;
      box-sizing: border-box;
      border: 1px dotted #ccc;
      text-align: center;
      overflow: hidden;
      break-inside: avoid;
    }
    .etiquette-titre {
      width: 100%;
      font-weight: 700;
      font-size: 11pt;
      line-height: 1.2;
      max-height: 2.4em;
      overflow: hidden;
    }
    .etiquette img {
      height: 18mm;
      max-width: 55mm;
      object-fit: contain;
    }
  </style>
</head>
<body>
  <div class="grille-etiquettes">${cartesHtml}</div>
</body>
</html>`;
}

// =============================================================================
// 3. Ouverture fenêtre & impression
// =============================================================================
/**
 * @param {Array<{ titre?: string, codeBarre?: string|null, scannableCodebarre?: string|null }>} etiquettes
 * @param {{ titrePage?: string }} [options]
 */
export function imprimerPlancheEtiquettes(etiquettes, options = {}) {
  const liste = Array.isArray(etiquettes) ? etiquettes : [];
  if (liste.length === 0) {
    return false;
  }

  const titrePage = echapperHtml(options.titrePage || TITRE_PAGE_DEFAUT);
  const cartesHtml = construireCartesHtml(liste);

  const win = window.open("", "_blank", OPTIONS_FENETRE_IMPRESSION);
  if (!win) {
    alert("Autorise les pop-ups pour imprimer les étiquettes.");
    return false;
  }

  win.document.open();
  win.document.write(construireDocumentImpression(titrePage, cartesHtml));
  win.document.close();

  const lancerImpression = () => {
    win.focus();
    win.print();
    win.close();
  };

  if (win.document.readyState === "complete") {
    setTimeout(lancerImpression, DELAI_IMPRESSION_MS);
  } else {
    win.onload = () => setTimeout(lancerImpression, DELAI_IMPRESSION_MS);
  }

  return true;
}
