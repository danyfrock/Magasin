import { BilletageBaseModel } from "./billetageBaseModel.js";

export class BilletageModel extends BilletageBaseModel {
    constructor({ id, devise, valeurFaciale, quantite, sousTotal }) {
        super({ devise, valeurFaciale, quantite });
        this.id = id;
        this.sousTotal = sousTotal;
    }

    static fromDto(dto) {
        return new BilletageModel(dto);
    }
}
