using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Magasin.Api.Dtos
{
    public record ProduitCreateDto(string Nom, decimal Prix, decimal PrixAchat, string? Description, ImageSwitch Image);
}   