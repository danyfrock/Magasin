namespace Magasin.Api.Dtos
{
    public record BilletageCreateDto(
        string Devise,
        decimal ValeurFaciale,
        int Quantite
    );

    public record BilletageResponseDto(
        int Id,
        string Devise,
        decimal ValeurFaciale,
        int Quantite,
        decimal SousTotal
    );
}