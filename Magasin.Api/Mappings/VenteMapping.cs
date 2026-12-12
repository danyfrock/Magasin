using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;

namespace Magasin.Api.Mappings;

public static class VenteMapping
{
    public static VenteResponseDto ToDto(this Vente vente)
    {
        return new VenteResponseDto(
            Id: vente.Id,
            CodeBarre: vente.CodeBarre,
            ScannableCodebarre: Helpers.GenererCodeBarre(vente.CodeBarre),
            Date: vente.Date,
            Total: vente.Total,
            TauxChangeId: vente.TauxChangeId,
            deviseCaisse: vente.DeviseCaisse,
            Lignes: vente.Lignes.Select(l => new LigneVenteResponseDto(
                Id: l.Id,
                ProduitId: l.ProduitId,
                ProduitNom: l.Produit?.Nom ?? $"Produit #{l.ProduitId}",
                Quantite: l.Quantite,
                PrixUnitaire: l.PrixUnitaire
            )).ToList(),
            Paiements: vente.Paiements.Select(p => new LignePaiementResponseDto(
                Id: p.Id,
                Type: p.Type,
                MoyenPaiement: p.MoyenPaiement,
                Montant: p.Montant,
                Devise: p.Devise,
                MontantOriginal: p.MontantOriginal
            )).ToList(),
            EstFinalisee: vente.EstFinalisee,
            CaisseId: vente.OuvertureCaisse?.Caisse?.Id,
            NomCaisse: vente.OuvertureCaisse?.Caisse?.Nom
        );
    }

    public static Vente ToEntity(this VenteCreateDto dto, List<Produit> produits)
    {
        Vente vente = new()
        {
            Date = DateTime.UtcNow,
            TauxChangeId = dto.TauxChangeId,
            DeviseCaisse = dto.DeviseCaisse,
            EstFinalisee = dto.EstFinalisee,
            Lignes = dto.Lignes.Select(l => l.ToEntity(produits)).ToList(),
            Paiements = dto.Paiements.Select(p => p.ToEntity()).ToList(),
            OuvertureCaisseId = dto.OuvertureCaisseId
        };

        vente.Total = vente.Lignes.Sum(l => l.Quantite * l.PrixUnitaire);


        if (dto.Rendu != 0)
        {
            vente.Paiements.Add(CreerRendu(dto.Rendu));
        }

        return vente;
    }

    private static LigneVente ToEntity(
        this LigneVenteDto ligne,
        List<Produit> produits)
    {
        Produit produit = produits.First(p => p.Id == ligne.ProduitId);
        return ligne.ToEntity(produit);
    }

    private static LigneVente ToEntity(
        this LigneVenteDto ligne,
        Produit produit)
    {
        return new LigneVente
        {
            ProduitId = produit.Id,
            Quantite = ligne.Quantite,
            PrixUnitaire = produit.Prix,
            PrixAchat = produit.PrixAchat
        };
    }

    private static LignePaiement ToEntity(
        this LignePaiementDto dto)
    {
        return new LignePaiement
        {
            Type = "paiement",
            MoyenPaiement = dto.MoyenPaiement,
            Montant = dto.Montant,
            Devise = dto.Devise,
            MontantOriginal = dto.MontantOriginal
        };
    }

    private static LignePaiement CreerRendu(decimal montant)
    {
        return new LignePaiement
        {
            Type = "rendu",
            MoyenPaiement = "especes",
            Montant = -montant
        };
    }
}