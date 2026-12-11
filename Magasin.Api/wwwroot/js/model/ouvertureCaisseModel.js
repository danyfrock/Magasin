import { BilletageModel } from "./billetageModel.js";

export class OuvertureCaisseModel {
    constructor({ id, caisseId, dateOuverture, estOuverte, billetages }) {
        this.id = id;
        this.caisseId = caisseId;
        this.dateOuverture = dateOuverture;
        this.estOuverte = estOuverte;
        this.billetages = (billetages ?? []).map(b =>
            b instanceof BilletageModel ? b : BilletageModel.fromDto(b)
        );
    }

    static fromDto(dto) {
        return new OuvertureCaisseModel(dto);
    }
}
