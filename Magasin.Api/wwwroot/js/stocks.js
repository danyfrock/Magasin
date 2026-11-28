// --- État global du stock ---
let stockTable = null;

document.addEventListener("DOMContentLoaded", () => {
    initialiserGrille();
    initialiserFormulaire();
    chargerStocks();
});

// --- Grille (Tabulator) ---
function initialiserGrille() {
    stockTable = new Tabulator("#stock-table", {
        layout: "fitColumns",
        pagination: true,
        paginationSize: 15,
        paginationSizeSelector: [10, 15, 25, 50],
        placeholder: "Aucun stock",
        columns: [
            {
                title: "Produit",
                field: "produitNom",
                headerFilter: "input",
                sorter: "string"
            },
            {
                title: "Code-barres",
                field: "codeBarre",
                headerFilter: "input",
                sorter: "string"
            },
            {
                title: "Code-barres scannable",
                field: "scannableCodebarre",
                formatter: (cell) => {
                    const base64 = cell.getValue();
                    if (!base64) return "";
                    return `<img src="data:image/png;base64,${base64}" alt="Code-barres" style="height: 50px; max-width: 180px;">`;
                },
                hozAlign: "center",
                headerSort: false,
                width: 200
            },
            {
                title: "Quantité",
                field: "quantite",
                headerFilter: "input",
                sorter: "number",
                hozAlign: "right"
            }
        ]
    });

    const btnImprimer = document.getElementById("btn-imprimer");
            if (btnImprimer) {
                btnImprimer.addEventListener("click", () => {
                    imprimerEtiquettes();
                });
            }
}

// --- Fonction de génération et d'impression des étiquettes ---
function imprimerEtiquettes() {
    if (!stockTable) return;
    
    // Récupérer UNIQUEMENT les lignes filtrées du tableau Tabulator (toutes pages confondues)
    const donneesFiltrees = stockTable.getData("active");
    const printArea = document.getElementById("print-area");
    if (!printArea) return;

    // Vider la zone d'impression précédente
    printArea.innerHTML = "";

    let totalEtiquettes = 0;

    // Parcourir chaque produit issu du filtre
    donneesFiltrees.forEach(produit => {
        const quantite = Number(produit.quantite) || 0;

        // ssi n > 0
        if (quantite > 0) {
            // Créer n étiquettes pour ce produit
            for (let i = 0; i < quantite; i++) {
                totalEtiquettes++;

                const etiquetteDiv = document.createElement("div");
                etiquetteDiv.className = "etiquette";

                const nomDiv = document.createElement("div");
                nomDiv.className = "etiquette-nom";
                nomDiv.textContent = produit.produitNom || "Produit sans nom";

                etiquetteDiv.appendChild(nomDiv);

                if (produit.scannableCodebarre) {
                    const img = document.createElement("img");
                    img.src = `data:image/png;base64,${produit.scannableCodebarre}`;
                    img.alt = produit.codeBarre || "Code-barres";
                    etiquetteDiv.appendChild(img);
                }

                printArea.appendChild(etiquetteDiv);
            }
        }
    });

    if (totalEtiquettes === 0) {
        alert("Aucune étiquette à imprimer pour ce filtre (quantités à 0 ou aucun résultat).");
        return;
    }

    // Lancer la fenêtre d'impression du navigateur
    window.print();
}

// --- Formulaire & Événements ---
function initialiserFormulaire() {
    const codeBarre = document.getElementById("code-barre");
    const quantite = document.getElementById("quantite");
    const formulaire = document.getElementById("stock-form");
    const boutonAnnuler = document.getElementById("btn-annuler");

    codeBarre.addEventListener("input", verifierFormulaire);
    quantite.addEventListener("input", verifierFormulaire);

    formulaire.addEventListener("submit", mettreAJourStock);
    boutonAnnuler.addEventListener("click", nettoyerFormulaire);
}

// --- Chargement des données ---
async function chargerStocks() {
    try {
        const stocks = await apiCall("/api/stocks");
        stockTable.setData(stocks);
    } catch (error) {
        afficherErreur("Impossible de charger les stocks.");
    }
}

// --- Vérification interactive du formulaire ---
    async function verifierFormulaire() {
        const codeBarre = document.getElementById("code-barre").value.trim();
        const quantite = document.getElementById("quantite").value;
        const boutonValider = document.getElementById("btn-valider");
        const message = document.getElementById("message-validation");

        boutonValider.disabled = true;
        message.textContent = "";

        if (codeBarre === "") {
            message.textContent = "Saisir un code-barres.";
            return;
        }

        if (quantite === "") {
            message.textContent = "Saisir une quantité.";
            return;
        }

        if (!Number.isInteger(Number(quantite))) {
            message.textContent = "La quantité doit être un nombre entier.";
            return;
        }

        try {
            await apiCall(`/api/stocks/codebarre/${encodeURIComponent(codeBarre)}`);

            boutonValider.disabled = false;
            message.textContent = "";
        }
        catch (error) {
            boutonValider.disabled = true;
            message.textContent = "Code-barres introuvable.";
        }
    }

// --- Mise à jour du stock ---
async function mettreAJourStock(event) {
    event.preventDefault();

    const codeBarre = document.getElementById("code-barre").value.trim();
    const quantite = Number(document.getElementById("quantite").value);
    const boutonValider = document.getElementById("btn-valider");

    if (codeBarre === "" || !Number.isInteger(quantite)) return;

    boutonValider.disabled = true;

    try {
        await apiCall("/api/stocks", {
            method: "PUT",
            body: JSON.stringify({ codeBarre, quantite })
        });

        afficherSucces();
        nettoyerFormulaire();
        await chargerStocks();
    } catch (error) {
        if (error.response && error.response.status === 404) {
            afficherErreur("Aucun stock trouvé pour ce code-barres.");
        } else {
            afficherErreur("Impossible de mettre à jour le stock.");
        }
        boutonValider.disabled = false;
    }
}

// --- Utilitaires visuels et de réinitialisation ---
function nettoyerFormulaire() {
    document.getElementById("stock-form").reset();
    document.getElementById("btn-valider").disabled = true;
}

function afficherSucces() {
    const message = document.getElementById("message-succes");
    message.textContent = "✓ Stock mis à jour";
    message.classList.add("visible");

    setTimeout(() => {
        message.classList.remove("visible");
    }, 2500);
}

function afficherErreur(messageTexte) {
    alert(messageTexte);
}

function filtrerParCodeBarre(codeBarre) {
    if (!stockTable) return;
    const valeur = codeBarre ? String(codeBarre) : "";
    stockTable.setHeaderFilterValue("codeBarre", valeur);
    stockTable.setFilter("codeBarre", "like", valeur);
}

async function reprendreProduitStockDepuisPotCommun(detail = {}) {
    const { produitId, venteId } = detail;

    if (venteId || !produitId) 
        {
            Console.warn("Impossible de filtrer le stock depuis le pot commun : venteId present ou produitId manquant.");
            return;
        }

    try {
        const produit = await apiCall(`/api/produits/id/${produitId}`);
        if (!produit?.codeBarre) {
            afficherErreur("Produit ou code-barres introuvable.");
            return;
        }

        filtrerParCodeBarre(produit.codeBarre);
    } catch {
        afficherErreur("Impossible de récupérer le produit pour le filtre.");
    }
}

document.addEventListener("pot-commun:reprendre", event => {
    reprendreProduitStockDepuisPotCommun(event.detail);
});
