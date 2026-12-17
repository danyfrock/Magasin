/**
 * =============================================================================
 * IMPRESSION TICKET DE CAISSE
 * =============================================================================
 *
 * Structure du fichier (stable, sans numéros de ligne) :
 *
 * 1. Constantes
 * 2. Échappement HTML & construction des sections du ticket
 * 3. Ouverture fenêtre & impression
 * =============================================================================
 */

// =============================================================================
// 1. Constantes
// =============================================================================
const LOCALE_DATE_FR = "fr-FR";
const OPTIONS_FENETRE_TICKET = "width=400,height=600";
const DELAI_IMPRESSION_TICKET_MS = 250;

// =============================================================================
// 2. Échappement HTML & construction des sections du ticket
// =============================================================================
function echapperHtml(valeur) {
  return String(valeur ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function construireLignesHtml(lignes = []) {
  return (lignes || []).map(ligne => `
    <tr>
      <td>${echapperHtml(ligne.produitNom)}</td>
      <td class="center">${echapperHtml(ligne.quantite)}</td>
      <td class="right">${echapperHtml(ligne.prixUnitaireFormate)}</td>
      <td class="right">${echapperHtml(ligne.sousTotalFormate)}</td>
    </tr>
  `).join("");
}

function construirePaiementsHtml(venteData) {
  const paiementsHtml = (venteData.paiements || []).map(p =>
    `<div class="ligne-paiement"><span>• ${echapperHtml(p.libelle)}</span></div>`
  ).join("");

  const totalEncaisseHtml = venteData.totalEncaisseFormate
    ? `<div class="ligne-paiement"><span>• TOTAL ENCAISSÉ : ${echapperHtml(venteData.totalEncaisseFormate)}</span></div>`
    : "";

  const renduHtml = venteData.renduFormate
    ? `<div class="ligne-paiement"><span>• RENDU : ${echapperHtml(venteData.renduFormate)}</span></div>`
    : "";

  return `${paiementsHtml}${totalEncaisseHtml}${renduHtml}`;
}

function construireCodeBarreHtml(venteData) {
  if (!venteData?.scannableCodebarre) return "";

  // Nettoyage des espaces éventuels dans le base64
  const base64Clean = String(venteData.scannableCodebarre).replace(/\s/g, "");

  if (!base64Clean.startsWith("iVBORw0KGgo")) {
    console.warn("scannableCodebarre ne semble pas être un PNG base64 valide");
    return "";
  }

  const alt = echapperHtml(
    venteData.codeBarre || (venteData.id ? `Ticket #${venteData.id}` : "Code-barres")
  );

  const texteCode = venteData.codeBarre
    ? `<div class="code-barre-texte">${echapperHtml(venteData.codeBarre)}</div>`
    : "";

  return `
    <hr>
    <div class="zone-code-barre">
      <img 
        src="data:image/png;base64,${base64Clean}" 
        alt="${alt}"
      >
      ${texteCode}
    </div>
  `;
}

function construireDocumentTicket(venteData) {
  const dateFormatee = echapperHtml(
    new Date(venteData.date || Date.now()).toLocaleString(LOCALE_DATE_FR)
  );
  const ticketIdHtml = venteData.id
    ? `<p>Ticket #${echapperHtml(venteData.id)}</p>`
    : "";
  const lignesHtml = construireLignesHtml(venteData.lignes);
  const paiementsBlocHtml = construirePaiementsHtml(venteData);
  const codeBarreBlocHtml = construireCodeBarreHtml(venteData);

  return `
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <title>Ticket de Caisse</title>
      <style>
        body {
          font-family: 'Courier New', Courier, monospace;
          font-size: 12px;
          color: #000;
          width: 80mm;
          margin: 0 auto;
          padding: 10px;
          background: #fff;
        }
        .ticket-header, .ticket-footer, .zone-code-barre {
          text-align: center;
        }
        .ticket-header h2 {
          margin: 0 0 5px 0;
          font-size: 16px;
        }
        hr {
          border: none;
          border-top: 1px dashed #000;
          margin: 8px 0;
        }
        table {
          width: 100%;
          border-collapse: collapse;
        }
        th, td {
          padding: 3px 2px;
          font-size: 11px;
          text-align: left;
        }
        th {
          border-bottom: 1px solid #000;
        }
        .right { text-align: right; }
        .center { text-align: center; }
        .ticket-totaux {
          font-size: 14px;
          margin-top: 8px;
        }
        .ligne-paiement {
          display: flex;
          justify-content: space-between;
        }
        .zone-code-barre {
          margin: 8px 0;
        }
        .zone-code-barre img {
          max-width: 70mm;
          max-height: 18mm;
          object-fit: contain;
          display: block;
          margin: 0 auto;
        }
        .code-barre-texte {
          font-size: 10px;
          margin-top: 3px;
          letter-spacing: 1px;
        }
        @media print {
          body { width: 100%; margin: 0; padding: 0; }
        }
      </style>
    </head>
    <body>
      <div class="ticket-header">
        <h2>MAGASIN</h2>
        <p>Date : ${dateFormatee}</p>
        ${ticketIdHtml}
      </div>
      <hr>
      <table>
        <thead>
          <tr>
            <th>Désignation</th>
            <th class="center">Qté</th>
            <th class="right">P.U</th>
            <th class="right">Total</th>
          </tr>
        </thead>
        <tbody>
          ${lignesHtml}
        </tbody>
      </table>
      <hr>
      <div class="ticket-totaux right">
        <p><strong>TOTAL : ${echapperHtml(venteData.totalFormate)}</strong></p>
      </div>
      <hr>
      <div class="section-paiements">
        <strong>Paiements :</strong>
        ${paiementsBlocHtml}
      </div>
      ${codeBarreBlocHtml}
      <hr>
      <div class="ticket-footer">
        <p>Merci pour votre achat !<br>À bientôt dans notre magasin.</p>
      </div>
    </body>
    </html>
  `;
}

// =============================================================================
// 3. Ouverture fenêtre & impression
// =============================================================================
export function imprimerTicketCaisse(venteData) {
  if (!venteData) {
    alert("Aucune donnée de vente à imprimer.");
    return;
  }

  const fenetre = window.open("", "_blank", OPTIONS_FENETRE_TICKET);
  if (!fenetre) {
    alert("La fenêtre d'impression a été bloquée par le navigateur.");
    return;
  }

  fenetre.document.open();
  fenetre.document.write(construireDocumentTicket(venteData));
  fenetre.document.close();
  fenetre.focus();

  setTimeout(() => {
    fenetre.print();
    fenetre.close();
  }, DELAI_IMPRESSION_TICKET_MS);
}