import { BilletageModel } from "./billetageModel.js";

export class ClotureCaisseModel {
    constructor({
        id,
        ouvertureCaisseId,
        caisseId,
        dateOuverture,
        dateCloture,
        commentaire,
        billetages
    }) {
        this.id = id;
        this.ouvertureCaisseId = ouvertureCaisseId;
        this.caisseId = caisseId;
        this.dateOuverture = dateOuverture;
        this.dateCloture = dateCloture;
        this.commentaire = commentaire;
        this.billetages = (billetages ?? []).map(b =>
            b instanceof BilletageModel ? b : BilletageModel.fromDto(b)
        );
    }

    static fromDto(dto) {
        return new ClotureCaisseModel(dto);
    }
}
