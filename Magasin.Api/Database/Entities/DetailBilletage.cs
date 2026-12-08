using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Magasin.Api.Database.Enums;

namespace Magasin.Api.Database.Entities
{
    public class DetailBilletage
    {
        public int Id { get; set; }


        public string Devise { get; set; } = null!; // ex: "XAF", "EUR"

        public decimal ValeurFaciale { get; set; }  // ex: 10000, 5000, 2000, 1000, 500, 100, 50...

        public decimal Montant => ValeurFaciale * Quantite;

        public int Quantite { get; set; }           // nombre de billets/pièces comptés

        public int? ClotureCaisseId { get; set; }
        public ClotureCaisse? ClotureCaisse { get; set; }
        public int? OuvertureCaisseId { get; set; }
        public OuvertureCaisse? OuvertureCaisse { get; set; }
    }
}