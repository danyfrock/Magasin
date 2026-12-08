namespace Magasin.Api.Dtos
{
    public record AnalyseDeviseDto(
        string Devise,
        decimal Ouverture,
        decimal VentesEspeces,
        decimal RendusEspeces,
        decimal Attendu,
        decimal Compte,
        decimal Ecart
    );
}