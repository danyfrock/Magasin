namespace Magasin.Api.Dtos;

public record CaisseCreateDto(
    string CodeBarre,
    string Nom,
    bool EstActive = true);

public record CaisseResponseDto(
    int Id,
    string CodeBarre,
    string? ScannableCodebarre,
    string Nom,
    bool EstActive);