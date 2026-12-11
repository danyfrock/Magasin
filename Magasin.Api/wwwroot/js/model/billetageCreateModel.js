import { BilletageBaseModel } from "./billetageBaseModel.js";

export class BilletageCreateModel extends BilletageBaseModel {
    constructor({ devise, valeurFaciale, quantite }) {
        super({ devise, valeurFaciale, quantite });
    }

    toDto() {
        return {
            devise: this.devise,
            valeurFaciale: this.valeurFaciale,
            quantite: this.quantite
        };
    }
}
