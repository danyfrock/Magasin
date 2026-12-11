import { AnalyseClotureBaseModel } from "./analyseClotureBaseModel.js";
import { BilletageModel } from "./billetageModel.js";

export class AnalyseClotureModel extends AnalyseClotureBaseModel {
    constructor(dto) {
        super(dto);

        this.nomCaisse = dto.nomCaisse;

        this.billetages = (dto.billetages ?? []).map(b =>
            b instanceof BilletageModel ? b : BilletageModel.fromDto(b)
        );
    }

    static fromDto(dto) {
        return new AnalyseClotureModel(dto);
    }
}