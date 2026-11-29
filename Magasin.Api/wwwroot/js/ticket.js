// --- Module d'impression de ticket de caisse unifié ---

function imprimerTicketCaisse(venteData) {
    if (!venteData) {
        alert("Aucune donnée de vente à imprimer.");
        return;
    }

    const fenetre = window.open("", "_blank", "width=400,height=600");
    if (!fenetre) {
        alert("La fenêtre d'impression a été bloquée par le navigateur.");
        return;
    }

    const dateFormatee = new Date(venteData.date || Date.now()).toLocaleString("fr-FR");

    const lignesHtml = (venteData.lignes || []).map(ligne => `
        <tr>
            <td>${ligne.produitNom}</td>
            <td class="center">${ligne.quantite}</td>
            <td class="right">${ligne.prixUnitaireFormate}</td>
            <td class="right">${ligne.sousTotalFormate}</td>
        </tr>
    `).join("");

    const paiementsHtml = (venteData.paiements || []).map(p =>
        `<div class="ligne-paiement"><span>• ${p.libelle}</span></div>`
    ).join("");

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
                ${venteData.id ? `<p>Ticket #${venteData.id}</p>` : ''}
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
                <p><strong>TOTAL : ${venteData.totalFormate}</strong></p>
            </div>
            <hr>
            <div class="section-paiements">
                <strong>Paiements :</strong>
                ${paiementsHtml}
                ${venteData.totalEncaisseFormate ? `<div class="ligne-paiement"><span>• TOTAL ENCAISSÉ : ${venteData.totalEncaisseFormate}</span></div>` : ''}
                ${venteData.renduFormate ? `<div class="ligne-paiement"><span>• RENDU : ${venteData.renduFormate}</span></div>` : ''}
            </div>
            <hr>
            <div class="ticket-footer">
                <p>Merci pour votre achat !<br>À bientôt dans notre magasin.</p>
            </div>
        </body>
        </html>
    `;

    fenetre.document.documentElement.innerHTML = contenuHtml;
    fenetre.focus();
    setTimeout(() => {
        fenetre.print();
        fenetre.close();
    }, 250);
}