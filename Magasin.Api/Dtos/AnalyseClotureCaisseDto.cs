using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Dtos
{
public class AnalyseClotureCaisseDto
{
    public int OuvertureCaisseId { get; init; }

    public int CaisseId { get; init; }

    public DateTime DateOuverture { get; init; }

    public int NombreVentes { get; init; }

    public decimal TotalRecu { get; init; }

    public decimal TotalVendu { get; init; }

    public decimal TotalRendu { get; init; }

    public decimal Ecart => TotalRecu - TotalVendu - TotalRendu;

    public IReadOnlyList<AnalyseDeviseDto> DetailParDevise { get; init; } = [];

    public IReadOnlyList<BilletageCreateDto> Billetages { get; init; } = [];

    public string? Commentaire { get; init; }
}
}