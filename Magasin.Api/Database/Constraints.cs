using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Database
{
    public class Constraints
    {
            public const string CK_DetailBilletage_OuvertureOrCloture =
        "CK_DetailBilletage_OuvertureOrCloture";

            public const string IX_Caisses_Code =
                "IX_Caisses_Code";

            public const string IX_OuverturesCaisse_CaisseId_Active =
                "IX_OuverturesCaisse_CaisseId_Active";
    }
}