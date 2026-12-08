using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Database.Entities
{

    public class ClotureCaisse
    {
        public int Id { get; set; }

        public string? Commentaire { get; set; }

        public ICollection<DetailBilletage> Billetages { get; set; } = [];
        public int OuvertureCaisseId { get; set; }
        public OuvertureCaisse OuvertureCaisse { get; set; } = null!;
        public DateTime DateCloture { get; internal set; }
        public AnalyseClotureCaisse? Analyse { get; set; }
    }
}