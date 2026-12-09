using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Database.Entities
{
    public class OuvertureCaisse
    {
        public int Id { get; set; }

        public int CaisseId { get; set; }
        public Caisse Caisse { get; set; } = null!;

        public DateTime DateOuverture { get; set; }

        public ICollection<DetailBilletage> Billetages { get; set; } = [];

        public ClotureCaisse? ClotureCaisse { get; set; }
        public ICollection<Vente> Ventes { get; set; } = new List<Vente>();
        public bool EstOuverte { get; set; } = true;

    }
}