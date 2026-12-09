using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Database.Entities
{
    public class AnalyseDetailDevise
    {
        public int Id { get; set; }

        public int AnalyseClotureCaisseId { get; set; }

        public AnalyseClotureCaisse AnalyseClotureCaisse { get; set; } = null!;

        public string Devise { get; set; } = null!;

        public decimal SommeAlOuverture { get; set; }

        public decimal VentesEspeces { get; set; }

        public decimal RendusEspeces { get; set; }

        public decimal Attendu { get; set; }

        public decimal Compte { get; set; }

        public decimal Ecart { get; set; }
    }
}