export class CaisseCreateModel {
    constructor({ codeBarre,  nom, estActive }) {
        this.codeBarre = codeBarre;
        this.nom = nom;
        this.estActive = estActive;
    }

    toDto() {
        return {
            codeBarre: this.codeBarre,
            nom: this.nom,
            estActive: this.estActive
        };
    }
}
