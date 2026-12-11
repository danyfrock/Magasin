export class AnalyseDetailDeviseModel {
    constructor({
        devise,
        sommeAlOuverture,
        ventesEspeces,
        rendusEspeces,
        attendu,
        compte,
        ecart
    }) {
        this.devise = devise;
        this.sommeAlOuverture = sommeAlOuverture;
        this.ventesEspeces = ventesEspeces;
        this.rendusEspeces = rendusEspeces;
        this.attendu = attendu;
        this.compte = compte;
        this.ecart = ecart;
    }

    static fromDto(dto) {
        return new AnalyseDetailDeviseModel(dto);
    }
}
