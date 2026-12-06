using System;
using System.Drawing;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Dtos
{
    public record ProduitResponseDto(int Id, string CodeBarre, string Nom, decimal Prix, decimal PrixAchat, string? Description, ImageSwitch Image, string? ScannableCodebarre, bool EstSupprime);
}