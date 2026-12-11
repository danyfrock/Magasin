using System;
using System.Collections.Generic;
using System.Linq;
using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;

namespace Magasin.Api.Mappings
{
    public static class SessionCaisseMapping
    {
        // ******** CAISSE **********

        public static Caisse ToEntity(this CaisseCreateDto dto)
        {
            return new Caisse
            {
                // CodeBarre =  dto.CodeBarre.Trim(), // affectation doit etre effectuee par la BDD pour generer un code unique
                Nom = dto.Nom.Trim(),
                EstActive = dto.EstActive
            };
        }

        public static CaisseResponseDto ToDto(this Caisse caisse)
        {
            return new CaisseResponseDto(
                Id: caisse.Id,
                CodeBarre: caisse.CodeBarre,
                ScannableCodebarre: Helpers.GenererCodeBarre(caisse.CodeBarre),
                Nom: caisse.Nom,
                EstActive: caisse.EstActive);
        }

        // ******** DETAIL BILLETAGE **********

        public static DetailBilletage ToEntity(this BilletageCreateDto dto)
        {
            return new DetailBilletage
            {
                Devise = dto.Devise.Trim().ToUpperInvariant(),
                ValeurFaciale = dto.ValeurFaciale,
                Quantite = dto.Quantite
            };
        }

        public static BilletageResponseDto ToDto(this DetailBilletage billetage)
        {
            decimal sousTotal = billetage.ValeurFaciale * billetage.Quantite;

            return new BilletageResponseDto(
                Id: billetage.Id,
                Devise: billetage.Devise,
                ValeurFaciale: billetage.ValeurFaciale,
                Quantite: billetage.Quantite,
                SousTotal: sousTotal);
        }

        // ******** OUVERTURE CAISSE **********

        public static OuvertureCaisse ToEntity(
            this OuvrirCaisseCreateDto dto,
            DateTime? dateOuverture = null)
        {
            return new OuvertureCaisse
            {
                CaisseId = dto.CaisseId
                    ?? throw new ArgumentException("CaisseId est obligatoire.", nameof(dto)),
                DateOuverture = dateOuverture ?? DateTime.UtcNow,
                Billetages = dto.Billetages
                    .Select(b => b.ToEntity())
                    .ToList()
            };
        }

        public static OuvertureCaisseResponseDto ToDto(this OuvertureCaisse ouverture)
        {
            List<BilletageResponseDto> billetages = ouverture.Billetages
                .Select(b => b.ToDto())
                .ToList();

            return new OuvertureCaisseResponseDto(
                Id: ouverture.Id,
                CaisseId: ouverture.CaisseId,
                DateOuverture: ouverture.DateOuverture,
                EstCloturee: ouverture.ClotureCaisse != null,
                Billetages: billetages);
        }

        // ******** CLOTURE CAISSE **********

        public static ClotureCaisse ToEntity(
            this CloturerCaisseCreateDto dto)
        {
            return new ClotureCaisse
            {
                OuvertureCaisseId = dto.OuvertureCaisseId,
                DateCloture = DateTime.UtcNow,
                Commentaire = dto.Commentaire,
                Billetages = dto.Billetages
                    .Select(b => b.ToEntity())
                    .ToList()
            };
        }

        public static ClotureCaisseResponseDto ToDto(this ClotureCaisse cloture)
        {
            OuvertureCaisse ouverture = cloture.OuvertureCaisse
                ?? throw new InvalidOperationException(
                    "La navigation OuvertureCaisse doit être chargée pour mapper ClotureCaisse.");

            List<BilletageResponseDto> billetages = cloture.Billetages
                .Select(b => b.ToDto())
                .ToList();

            decimal fondInitial = ouverture.Billetages
                .Sum(b => b.ValeurFaciale * b.Quantite);

            return new ClotureCaisseResponseDto(
                Id: cloture.Id,
                OuvertureCaisseId: ouverture.Id,
                CaisseId: ouverture.CaisseId,
                DateOuverture: ouverture.DateOuverture,
                DateCloture: cloture.DateCloture,
                Commentaire: cloture.Commentaire,
                Billetages: billetages);
        }
    }
}