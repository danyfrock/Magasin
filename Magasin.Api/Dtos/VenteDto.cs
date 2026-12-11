using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Dtos
{
    public record VenteCreateDto(
        List<LigneVenteDto> Lignes,
        List<LignePaiementDto> Paiements,
        decimal Rendu,
        int? TauxChangeId,
        string DeviseCaisse,
        bool EstFinalisee,
        int? OuvertureCaisseId
    );
}