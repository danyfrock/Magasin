using System;
using System.Collections.Generic;

namespace Magasin.Api.Dtos
{
    public record CloturerCaisseCreateDto(
        int OuvertureCaisseId,
        string? Commentaire,
        IEnumerable<BilletageCreateDto> Billetages
    );

    public record ClotureCaisseResponseDto(
        int Id,
        int OuvertureCaisseId,
        int CaisseId,
        DateTime DateOuverture,
        DateTime DateCloture,
        string? Commentaire,
        IEnumerable<BilletageResponseDto> Billetages
    );
}