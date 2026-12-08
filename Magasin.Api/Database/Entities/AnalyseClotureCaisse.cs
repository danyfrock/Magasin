namespace Magasin.Api.Database.Entities
{
    public class AnalyseClotureCaisse
    {
        public int Id { get; set; }

        public int ClotureCaisseId { get; set; }
        public ClotureCaisse ClotureCaisse { get; set; } = null!;

        public DateTime DateAnalyse { get; set; }

        public int NombreVentes { get; set; }

        public decimal TotalRecu { get; set; }

        public decimal TotalVendu { get; set; }

        public decimal TotalRendu { get; set; }

        public string? Commentaire { get; set; }

        public ICollection<AnalyseDetailDevise> DetailsDevise { get; set; } = [];

    }
}