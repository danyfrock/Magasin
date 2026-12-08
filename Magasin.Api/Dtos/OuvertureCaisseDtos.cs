using System;
using System.Collections.Generic;

namespace Magasin.Api.Dtos
{
    public record OuvrirCaisseCreateDto(
        int? CaisseId,
        IReadOnlyList<BilletageCreateDto> Billetages
    );

    public record OuvertureCaisseResponseDto(
        int Id,
        int CaisseId,
        DateTime DateOuverture,
        bool EstCloturee,
        IReadOnlyList<BilletageResponseDto> Billetages
    );
}