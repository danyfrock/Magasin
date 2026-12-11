import { BilletageCreateModel } from "./billetageCreateModel.js";

export class OuvertureCaisseCreateModel {
    constructor({ caisseId, billetages }) {
        this.caisseId = caisseId;
        this.billetages = (billetages ?? []).map(b =>
            b instanceof BilletageCreateModel ? b : new BilletageCreateModel(b)
        );
    }

    toDto() {
        return {
            caisseId: this.caisseId,
            billetages: this.billetages.map(b => b.toDto())
        };
    }
}
