import { AnalyseDetailDeviseModel } from "./analyseDetailDeviseModel.js";

export class AnalyseClotureBaseModel {
    constructor({
        ouvertureCaisseId,
        caisseId,
        dateOuverture,
        nombreVentes,
        totalRecu,
        totalVendu,
        totalRendu,
        detailsDevise,
        commentaire
    }) {
        this.ouvertureCaisseId = ouvertureCaisseId;
        this.caisseId = caisseId;
        this.dateOuverture = dateOuverture;
        this.nombreVentes = nombreVentes;
        this.totalRecu = totalRecu;
        this.totalVendu = totalVendu;
        this.totalRendu = totalRendu;

        this.detailsDevise = (detailsDevise ?? []).map(d =>
            d instanceof AnalyseDetailDeviseModel
                ? d
                : AnalyseDetailDeviseModel.fromDto(d)
        );

        this.commentaire = commentaire;
    }

    get ecart() {
        return this.totalRecu - this.totalVendu - this.totalRendu;
    }
}