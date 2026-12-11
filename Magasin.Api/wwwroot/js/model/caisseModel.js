export class CaisseModel {
    constructor({ id, codeBarre, scannableCodebarre, nom, estActive }) {
        this.id = id;
        this.codeBarre = codeBarre ?? "";
        this.scannableCodebarre = scannableCodebarre ?? null;
        this.nom = nom;
        this.estActive = estActive;
    }

    static fromDto(dto) {
        return new CaisseModel(dto);
    }
}
