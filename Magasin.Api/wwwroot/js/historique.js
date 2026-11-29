// --- État global et grilles ---
let ventes = [];
let venteSelectionnee = null;

let grilleVentes = null;
let grilleLignes = null;
let grillePaiements = null;

// Initialisation au chargement de la page
document.addEventListener("DOMContentLoaded", () => {
    chargerVentes();
});

// --- Chargement initial ---
async function chargerVentes() {
    try {
        ventes = await apiCall("/api/ventes");

        creerGrilleVentes();
        initialiserFiltres();

        if (ventes.length > 0) {
            selectionnerVente(ventes[0].id);
        }
    } catch (error) {
        console.error("Erreur lors du chargement des ventes :", error);
    }
}

// --- Pot commun ---
function construireVenteDepuisHistorique(vente) {
    const deviseCaisse = vente.deviseCaisse || "XOF";

    return {
        id: vente.id,
        lignes: (vente.lignes || []).map(ligne => ({
            produitId: ligne.produitId,
            quantite: ligne.quantite
        })),
        paiements: (vente.paiements || []).map(paiement => ({
            moyenPaiement: paiement.moyenPaiement,
            montant: paiement.montant,
            devise: paiement.devise || deviseCaisse,
            montantOriginal: paiement.montantOriginal ?? paiement.montant
        })),
        rendu: Number(vente.rendu) || 0,
        tauxChangeId: vente.tauxChangeId ?? null,
        deviseCaisse,
        estFinalisee: Boolean(vente.estFinalisee)
    };
}

function synchroniserVenteDetailPotCommun(openDrawer = false) {
    if (!window.potCommun) return;

    if (!venteSelectionnee) {
        window.potCommun.chargerVente(null);
        return;
    }

    const devise = venteSelectionnee.deviseCaisse || "XOF";
    window.potCommun.chargerVente(construireVenteDepuisHistorique(venteSelectionnee), {
        openDrawer,
        label: `Joint au message : Vente #${venteSelectionnee.id} (${venteSelectionnee.total} ${devise})`
    });
}
function construireDonneesTicketDepuisVente(vente) {
    const devise = vente.deviseCaisse || "XOF";
    const formater = val => `${Number(val) || 0} ${devise}`;

    const paiementsPositifs = (vente.paiements || []).filter(p => Number(p.montant) > 0);
    const totalEncaisse = paiementsPositifs.reduce((sum, p) => sum + (Number(p.montant) || 0), 0);
    const rendu = (vente.paiements || [])
        .filter(p => Number(p.montant) < 0)
        .reduce((sum, p) => sum + Math.abs(Number(p.montant) || 0), 0);

    return {
        id: vente.id,
        date: vente.date,
        totalFormate: formater(vente.total),
        lignes: (vente.lignes || []).map(ligne => {
            const qte = Number(ligne.quantite) || 0;
            const pu = Number(ligne.prixUnitaire) || 0;
            return {
                produitNom: ligne.produitNom,
                quantite: qte,
                prixUnitaireFormate: formater(pu),
                sousTotalFormate: formater(qte * pu)
            };
        }),
        paiements: paiementsPositifs.map(p => {
            const mode = String(p.moyenPaiement || p.mode || "").toUpperCase();
            const base = `${mode} : ${formater(p.montant)}`;
            const detailDevise = p.devise && p.devise !== devise && p.montantOriginal != null
                ? ` (${p.montantOriginal} ${p.devise})`
                : "";
            return { libelle: `${base}${detailDevise}` };
        }),
        totalEncaisseFormate: formater(totalEncaisse),
        renduFormate: rendu > 0 ? formater(rendu) : null
    };
}

// --- Filtres ---
function initialiserFiltres() {
    const typePeriode = document.getElementById("type-periode");
    const valeurPeriode = document.getElementById("valeur-periode");
    const produit = document.getElementById("produit");
    const boutonReinitialiser = document.getElementById("btn-reinitialiser");
    const boutonImprimer = document.getElementById("btn-imprimer");

document.getElementById("btn-imprimer-selection")?.addEventListener("click", () => {
    if (!venteSelectionnee) {
        alert("Veuillez sélectionner une vente dans la liste.");
        return;
    }
    imprimerTicketCaisse(construireDonneesTicketDepuisVente(venteSelectionnee));
});

    document.getElementById("btn-pot-commun-selection")?.addEventListener("click", () => {
        if (!venteSelectionnee) {
            alert("Veuillez sélectionner une vente dans la liste.");
            return;
        }
        synchroniserVenteDetailPotCommun(true);
    });

    typePeriode.addEventListener("change", () => {
        changerTypePeriode();
        appliquerFiltres();
    });

    valeurPeriode.addEventListener("change", appliquerFiltres);
    produit.addEventListener("input", appliquerFiltres);

    boutonImprimer.addEventListener("click", imprimerHistorique);
    boutonReinitialiser.addEventListener("click", reinitialiserFiltres);

    changerTypePeriode();
}

function changerTypePeriode() {
    const typePeriode = document.getElementById("type-periode");
    const valeurPeriode = document.getElementById("valeur-periode");
    const groupeValeur = document.querySelector(".filtre-periode-valeur");
    const label = groupeValeur.querySelector("label");

    const type = typePeriode.value;
    valeurPeriode.value = "";

    if (type === "jour") {
        valeurPeriode.type = "date";
        valeurPeriode.placeholder = "";
        label.textContent = "Date";
        groupeValeur.style.display = "block";
    } else if (type === "mois") {
        valeurPeriode.type = "month";
        valeurPeriode.placeholder = "";
        label.textContent = "Mois";
        groupeValeur.style.display = "block";
    } else if (type === "annee") {
        valeurPeriode.type = "number";
        valeurPeriode.placeholder = "Ex. 2026";
        valeurPeriode.min = "2000";
        valeurPeriode.max = "2100";
        label.textContent = "Année";
        groupeValeur.style.display = "block";
    } else {
        groupeValeur.style.display = "none";
    }
}

function appliquerFiltres() {
    const typePeriode = document.getElementById("type-periode").value;
    const valeurPeriode = document.getElementById("valeur-periode").value;
    const produit = document.getElementById("produit").value.trim();

    filtrerVentes(typePeriode, valeurPeriode, produit);
}

function filtrerVentes(typePeriode, valeurPeriode, produit) {
    const ventesFiltrees = ventes.filter(vente => {
        const dateVente = new Date(vente.date);
        let periodeCorrespond = true;

        if (typePeriode && valeurPeriode) {
            if (typePeriode === "jour") {
                const dateVenteFormatee = [
                    dateVente.getFullYear(),
                    String(dateVente.getMonth() + 1).padStart(2, "0"),
                    String(dateVente.getDate()).padStart(2, "0")
                ].join("-");
                periodeCorrespond = dateVenteFormatee === valeurPeriode;
            } else if (typePeriode === "mois") {
                const moisVente = [
                    dateVente.getFullYear(),
                    String(dateVente.getMonth() + 1).padStart(2, "0")
                ].join("-");
                periodeCorrespond = moisVente === valeurPeriode;
            } else if (typePeriode === "annee") {
                periodeCorrespond = String(dateVente.getFullYear()) === valeurPeriode;
            }
        }

        if (!periodeCorrespond) return false;
        if (!produit) return true;

        const termeRecherche = produit.toLowerCase();
        return (vente.lignes || []).some(ligne =>
            String(ligne.produitNom).toLowerCase().includes(termeRecherche)
        );
    });

    grilleVentes.setData(ventesFiltrees);

    if (ventesFiltrees.length > 0) {
        selectionnerVente(ventesFiltrees[0].id);
    } else {
        venteSelectionnee = null;
        document.getElementById("detail-vide").style.display = "block";
        document.getElementById("detail-contenu").style.display = "none";
        synchroniserVenteDetailPotCommun(false);
    }
}

function reinitialiserFiltres() {
    document.getElementById("type-periode").value = "";
    document.getElementById("valeur-periode").value = "";
    document.getElementById("produit").value = "";

    changerTypePeriode();
    filtrerVentes("", "", "");
}

// --- Grilles Tabulator ---
function creerGrilleVentes() {
    grilleVentes = new Tabulator("#liste-ventes", {
        data: ventes,
        index: "id",
        layout: "fitColumns",
        height: "400px",
        placeholder: "Aucune vente",
        columns: [
            {
                title: "Date",
                field: "date",
                formatter: cell => new Date(cell.getValue()).toLocaleString("fr-FR")
            },
            {
                title: "Total",
                field: "total",
                formatter: cell => {
                    const data = cell.getRow().getData();
                    return `${cell.getValue()} ${data.deviseCaisse || "XOF"}`;
                }
            },
            {
                title: "Devise",
                field: "deviseCaisse"
            },
            {
                title: "Articles",
                field: "lignes",
                formatter: cell => (cell.getValue() || []).reduce((total, ligne) => total + ligne.quantite, 0)
            }
        ]
    });

    grilleVentes.on("cellClick", (event, cell) => {
        const vente = cell.getRow().getData();
        selectionnerVente(vente.id);
    });
}

function selectionnerVente(id) {
    venteSelectionnee = ventes.find(vente => vente.id === id);

    if (!venteSelectionnee) return;

    const devise = venteSelectionnee.deviseCaisse || "XOF";

    document.getElementById("detail-vide").style.display = "none";
    document.getElementById("detail-contenu").style.display = "block";

    document.getElementById("detail-date").textContent = new Date(venteSelectionnee.date).toLocaleString("fr-FR");
    document.getElementById("detail-total").textContent = `${venteSelectionnee.total} ${devise}`;
    document.getElementById("detail-devise-caisse").textContent = devise;
    document.getElementById("detail-taux-change").textContent = venteSelectionnee.tauxChangeId || "N/A";

    afficherGrilleLignes();
    afficherGrillePaiements();
    synchroniserVenteDetailPotCommun(false);
}

let grilleLignesPrete = false;
let lignesEnAttente = null;

let grillePaiementsPrete = false;
let paiementsEnAttente = null;

function assurerGrilleLignes(devise) {
    if (!grilleLignes) {
        grilleLignes = new Tabulator("#detail-lignes", {
            data: [],
            layout: "fitColumns",
            height: "200px",
            placeholder: "Aucun article",
            columns: [
                { title: "Produit", field: "produitNom" },
                { title: "Qté", field: "quantite" },
                {
                    title: "Prix unit.",
                    field: "prixUnitaire",
                    formatter: cell => `${cell.getValue()} ${grilleLignes?.deviseCourante || "XOF"}`
                },
                {
                    title: "Sous-total",
                    formatter: cell => {
                        const ligne = cell.getRow().getData();
                        const d = grilleLignes?.deviseCourante || "XOF";
                        return `${Number(ligne.quantite) * Number(ligne.prixUnitaire)} ${d}`;
                    }
                }
            ]
        });

        grilleLignes.on("tableBuilt", () => {
            grilleLignesPrete = true;
            if (lignesEnAttente !== null) {
                const data = lignesEnAttente;
                lignesEnAttente = null;
                grilleLignes.replaceData(data);
            }
        });
    }
    grilleLignes.deviseCourante = devise;
}

function assurerGrillePaiements(deviseCaisse) {
    if (!grillePaiements) {
        grillePaiements = new Tabulator("#detail-paiements", {
            data: [],
            layout: "fitColumns",
            height: "150px",
            placeholder: "Aucun paiement",
            columns: [
                {
                    title: "Moyen",
                    field: "moyenPaiement",
                    formatter: cell => String(cell.getValue() || "").toUpperCase()
                },
                {
                    title: "Montant",
                    field: "montant",
                    formatter: cell => {
                        const p = cell.getRow().getData();
                        const d = grillePaiements?.deviseCourante || "XOF";

                        if (p.devise && p.devise !== d) {
                            return `${p.montantOriginal} ${p.devise} → <strong>${p.montant} ${d}</strong>`;
                        }
                        return `${cell.getValue()} ${d}`;
                    }
                }
            ]
        });

        grillePaiements.on("tableBuilt", () => {
            grillePaiementsPrete = true;
            if (paiementsEnAttente !== null) {
                const data = paiementsEnAttente;
                paiementsEnAttente = null;
                grillePaiements.replaceData(data);
            }
        });
    }
    grillePaiements.deviseCourante = deviseCaisse;
}

function afficherGrilleLignes() {
    const devise = venteSelectionnee.deviseCaisse || "XOF";
    const lignes = venteSelectionnee.lignes || [];
    assurerGrilleLignes(devise);

    if (!grilleLignesPrete) {
        lignesEnAttente = lignes;
        return;
    }
    grilleLignes.replaceData(lignes);
}

function afficherGrillePaiements() {
    const deviseCaisse = venteSelectionnee.deviseCaisse || "XOF";
    const paiements = venteSelectionnee.paiements || [];
    assurerGrillePaiements(deviseCaisse);

    if (!grillePaiementsPrete) {
        paiementsEnAttente = paiements;
        return;
    }
    grillePaiements.replaceData(paiements);
}

// --- Impression ---
function imprimerHistorique() {
    const ventesAImprimer = grilleVentes.getData();

    if (ventesAImprimer.length === 0) {
        alert("Aucune vente à imprimer.");
        return;
    }

    const fenetre = window.open("", "_blank");
    if (!fenetre) {
        alert("La fenêtre d'impression a été bloquée par le navigateur.");
        return;
    }

    let totalGeneral = 0;
    let premiereDevise = ventesAImprimer[0]?.deviseCaisse || "XOF";

    const ventesHtml = ventesAImprimer.map(vente => {
        totalGeneral += Number(vente.total) || 0;
        const deviseCaisse = vente.deviseCaisse || "XOF";

        const lignesHtml = (vente.lignes || []).map(ligne => {
            const sousTotal = Number(ligne.quantite) * Number(ligne.prixUnitaire);
            return `
                <tr>
                    <td>${ligne.produitNom}</td>
                    <td>${ligne.quantite}</td>
                    <td class="montant">${ligne.prixUnitaire} ${deviseCaisse}</td>
                    <td class="montant">${sousTotal} ${deviseCaisse}</td>
                </tr>
            `;
        }).join("");

        const paiementsHtml = (vente.paiements || []).map(paiement => {
            const montantAffichage = (paiement.devise && paiement.devise !== deviseCaisse)
                ? `${paiement.montantOriginal} ${paiement.devise} &rarr; ${paiement.montant} ${deviseCaisse}`
                : `${paiement.montant} ${deviseCaisse}`;

            return `
                <tr>
                    <td>${String(paiement.moyenPaiement || "").toUpperCase()}</td>
                    <td class="montant">${montantAffichage}</td>
                </tr>
            `;
        }).join("");

        return `
            <div class="vente">
                <div class="vente-entete">
                    <span>${new Date(vente.date).toLocaleString("fr-FR")}</span>
                    <span>${vente.total} ${deviseCaisse}</span>
                </div>

                <div class="section">Articles</div>
                <table>
                    <thead>
                        <tr>
                            <th>Produit</th>
                            <th>Quantité</th>
                            <th>Prix unitaire</th>
                            <th>Sous-total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${lignesHtml}
                    </tbody>
                </table>

                <div class="section">Paiements</div>
                <table>
                    <thead>
                        <tr>
                            <th>Moyen</th>
                            <th class="montant">Montant</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${paiementsHtml}
                    </tbody>
                </table>
            </div>
        `;
    }).join("");

    const contenu = `
        <!DOCTYPE html>
        <html lang="fr">
        <head>
            <meta charset="UTF-8">
            <title>Historique des ventes</title>
            <style>
                body { font-family: Arial, sans-serif; color: #222; margin: 30px; }
                h1 { margin-bottom: 25px; font-size: 24px; }
                .vente { margin-bottom: 30px; page-break-inside: avoid; }
                .vente-entete { display: flex; justify-content: space-between; border-bottom: 2px solid #333; padding-bottom: 8px; margin-bottom: 10px; font-weight: bold; }
                table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
                th, td { border: 1px solid #ccc; padding: 7px; text-align: left; }
                th { background: #f2f2f2; }
                .montant { text-align: right; }
                .section { margin-top: 12px; margin-bottom: 5px; font-weight: bold; }
                .total-general { border-top: 2px solid #333; margin-top: 25px; padding-top: 10px; font-size: 18px; font-weight: bold; text-align: right; }
                @media print { body { margin: 15mm; } }
            </style>
        </head>
        <body>
            <h1>Historique des ventes</h1>
            ${ventesHtml}
            <div class="total-general">
                Total des ventes : ${totalGeneral} ${premiereDevise}
            </div>
        </body>
        </html>
    `;

fenetre.document.documentElement.innerHTML = contenu;
fenetre.focus();

fenetre.onafterprint = () => {
    fenetre.close();
};

setTimeout(() => {
    fenetre.print();
}, 250);
}