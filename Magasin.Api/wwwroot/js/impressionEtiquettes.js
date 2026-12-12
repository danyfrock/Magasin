// Exemple : wwwroot/js/impressionEtiquettes.js
function echapperHtml(valeur) {
  return String(valeur ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * @param {Array<{ titre?: string, codeBarre?: string|null, scannableCodebarre?: string|null }>} etiquettes
 * @param {{ titrePage?: string }} [options]
 */
export function imprimerPlancheEtiquettes(etiquettes, options = {}) {
  const liste = Array.isArray(etiquettes) ? etiquettes : [];
  if (liste.length === 0) {
    return false;
  }

  const titrePage = echapperHtml(options.titrePage || "Étiquettes");

  const cartesHtml = liste.map(item => {
    const titre = echapperHtml(item.titre ?? "");
    const alt = echapperHtml(item.codeBarre || item.titre || "Code-barres");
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

  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    alert("Autorise les pop-ups pour imprimer les étiquettes.");
    return false;
  }

  win.document.open();
  win.document.write(`<!DOCTYPE html>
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
</html>`);
  win.document.close();

  const lancerImpression = () => {
    win.focus();
    win.print();
    win.close();
  };

  if (win.document.readyState === "complete") {
    setTimeout(lancerImpression, 50);
  } else {
    win.onload = () => setTimeout(lancerImpression, 50);
  }

  return true;
}
