using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Database.Entities
{
    public class Caisse
    {
        public int Id { get; set; }

        public string CodeBarre { get; set; } = null!; // ex: "CAISSE-1"

        public string Nom { get; set; } = null!;  // ex: "Caisse Principale"

        public bool EstActive { get; set; } = true;

        public ICollection<OuvertureCaisse> Ouvertures { get; set; } = [];
    }
}