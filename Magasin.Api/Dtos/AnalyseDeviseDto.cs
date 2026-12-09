namespace Magasin.Api.Dtos
{
    public record AnalyseDetailDeviseDto(
        string Devise,
        decimal SommeAlOuverture,
        decimal VentesEspeces,
        decimal RendusEspeces,
        decimal Attendu,
        decimal Compte,
        decimal Ecart
    );
}