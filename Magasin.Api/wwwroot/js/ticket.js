function echapperHtml(valeur) {
  return String(valeur ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function imprimerTicketCaisse(venteData) {
  if (!venteData) {
    alert("Aucune donnée de vente à imprimer.");
    return;
  }

  const fenetre = window.open("", "_blank", "width=400,height=600");
  if (!fenetre) {
    alert("La fenêtre d'impression a été bloquée par le navigateur.");
    return;
  }

  const dateFormatee = echapperHtml(new Date(venteData.date || Date.now()).toLocaleString("fr-FR"));
  const ticketIdHtml = venteData.id ? `<p>Ticket #${echapperHtml(venteData.id)}</p>` : "";

  const lignesHtml = (venteData.lignes || []).map(ligne => `
    <tr>
      <td>${echapperHtml(ligne.produitNom)}</td>
      <td class="center">${echapperHtml(ligne.quantite)}</td>
      <td class="right">${echapperHtml(ligne.prixUnitaireFormate)}</td>
      <td class="right">${echapperHtml(ligne.sousTotalFormate)}</td>
    </tr>
  `).join("");

  const paiementsHtml = (venteData.paiements || []).map(p =>
    `<div class="ligne-paiement"><span>• ${echapperHtml(p.libelle)}</span></div>`
  ).join("");

  const totalEncaisseHtml = venteData.totalEncaisseFormate
    ? `<div class="ligne-paiement"><span>• TOTAL ENCAISSÉ : ${echapperHtml(venteData.totalEncaisseFormate)}</span></div>`
    : "";

  const renduHtml = venteData.renduFormate
    ? `<div class="ligne-paiement"><span>• RENDU : ${echapperHtml(venteData.renduFormate)}</span></div>`
    : "";

  const contenuHtml = `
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
        .ticket-header, .ticket-footer {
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
        ${paiementsHtml}
        ${totalEncaisseHtml}
        ${renduHtml}
      </div>
      <hr>
      <div class="ticket-footer">
        <p>Merci pour votre achat !<br>À bientôt dans notre magasin.</p>
      </div>
    </body>
    </html>
  `;

  fenetre.document.open();
  fenetre.document.write(contenuHtml);
  fenetre.document.close();
  fenetre.focus();
  setTimeout(() => {
    fenetre.print();
    fenetre.close();
  }, 250);
}
