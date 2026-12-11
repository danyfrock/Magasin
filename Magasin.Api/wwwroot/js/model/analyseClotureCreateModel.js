import { BilletageCreateModel } from "./billetageCreateModel.js";

export class AnalyseClotureCreateModel {
    constructor({ ouvertureCaisseId, commentaire, billetages }) {
        this.ouvertureCaisseId = ouvertureCaisseId;
        this.commentaire = commentaire;
        this.billetages = (billetages ?? []).map(b =>
            b instanceof BilletageCreateModel ? b : new BilletageCreateModel(b)
        );
    }

    toDto() {
        return {
            ouvertureCaisseId: this.ouvertureCaisseId,
            commentaire: this.commentaire,
            billetages: this.billetages.map(b => b.toDto())
        };
    }
}