using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Dtos
{
    public class AnalyseClotureCreateDto: AnalyseClotureBaseDto
    {
        public IEnumerable<BilletageCreateDto> Billetages { get; init; } = [];

    }
    public class AnalyseClotureResponseDto: AnalyseClotureBaseDto
    {
        public IEnumerable<BilletageResponseDto> Billetages { get; init; } = [];
        public string NomCaisse { get; init; } = string.Empty;

    }
    public class AnalyseClotureBaseDto
    {
        public int OuvertureCaisseId { get; init; }

        public int CaisseId { get; init; }

        public DateTime DateOuverture { get; init; }

        public int NombreVentes { get; init; }

        public decimal TotalRecu { get; init; }

        public decimal TotalVendu { get; init; }

        public decimal TotalRendu { get; init; }

        public decimal Ecart => TotalRecu - TotalVendu - TotalRendu;

        public IEnumerable<AnalyseDetailDeviseDto> DetailsDevise { get; init; } = [];

        public string? Commentaire { get; init; }
    }
    
}