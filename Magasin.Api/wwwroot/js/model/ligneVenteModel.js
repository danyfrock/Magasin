import { createProduitModel } from "./produitModel.js";

export function createLigneVenteModel(source = {}) {

    const produit = createProduitModel({
        id: source.produitId ?? source.id,
        nom: source.produitNom ?? source.nom,
        prix: source.prixUnitaire ?? source.prix,
        codeBarre: source.codeBarre
    });

    const quantite = Math.max(
        0,
        Number(source.quantite) || 0
    );

    const sousTotal = produit.prix * quantite;

    function toDto() {
        return {
            produitId: produit.id,
            quantite
        };
    }

    return {
        produit,
        quantite,
        sousTotal,
        toDto
    };
}