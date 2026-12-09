using System;
using System.Collections.Generic;

namespace Magasin.Api.Dtos
{
    public record OuvrirCaisseCreateDto(
        int? CaisseId,
        IEnumerable<BilletageCreateDto> Billetages
    );

    public record OuvertureCaisseResponseDto(
        int Id,
        int CaisseId,
        DateTime DateOuverture,
        bool EstCloturee,
        IEnumerable<BilletageResponseDto> Billetages
    );
}