export function createPaiementModel(source = {}) {

    const mode = String(
        source.mode
        ?? source.moyenPaiement
        ?? "especes"
    );

    const montant = Number(source.montant) || 0;

    const devise = source.devise ?? null;

    const montantOriginal =
        Number(
            source.montantOriginal
            ?? montant
        ) || 0;

    const estRendu = montant < 0;

    function toDto() {
        return {
            moyenPaiement: mode,
            montant,
            devise,
            montantOriginal
        };
    }

    return {
        mode,
        montant,
        devise,
        montantOriginal,
        estRendu,
        toDto
    };
}