using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Dtos
{
    public record VenteResponseDto(
        int Id,
        string CodeBarre,
        string? ScannableCodebarre,
        DateTime Date,
        decimal Total,
        int? TauxChangeId,
        string deviseCaisse,
        List<LigneVenteResponseDto> Lignes,
        List<LignePaiementResponseDto> Paiements,
        bool EstFinalisee,
        int? OuvertureCaisseId,
        string? NomCaisse
    );
}