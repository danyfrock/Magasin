namespace Magasin.Api.Dtos;

public record CaisseCreateDto(
    string Code,
    string Nom,
    bool EstActive = true);

public record CaisseResponseDto(
    int Id,
    string Code,
    string Nom,
    bool EstActive);