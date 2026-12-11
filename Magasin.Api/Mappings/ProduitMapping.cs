using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;

namespace Magasin.Api.Mappings;

public static class ProduitMapping
{
    public static ProduitResponseDto ToDto(this Produit produit)
    {
        return new ProduitResponseDto(
            Id: produit.Id,
            CodeBarre: produit.CodeBarre,
            Nom: produit.Nom,
            Prix: produit.Prix,
            PrixAchat: produit.PrixAchat,
            Description: produit.Description,
            Image: new ImageSwitch(
                produit.Image?.ToDto(),
                null
            ),
            ScannableCodebarre: GenererCodeBarre(produit.CodeBarre),
            EstSupprime: produit.EstSupprime
        );
    }

    public static void UpdateProduit(
        this ProduitResponseDto dto,
        ref Produit produit)
    {
        produit.CodeBarre = dto.CodeBarre;
        produit.Nom = dto.Nom;
        produit.Prix = dto.Prix;
        produit.PrixAchat = dto.PrixAchat;
        produit.Description = dto.Description;
    }

    public static Produit ToEntity(this ProduitCreateDto dto)
    {
        return new Produit
        {
            Nom = dto.Nom,
            Prix = dto.Prix,
            PrixAchat = dto.PrixAchat,
            Description = dto.Description
        };
    }

    public static string? GenererCodeBarre(string codeBarre)
    {
        return Helpers.GenererCodeBarre(codeBarre);
    }
}