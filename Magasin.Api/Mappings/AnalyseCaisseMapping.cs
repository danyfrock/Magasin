using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;

namespace Magasin.Api.Mappings
{
    public static class AnalyseCaisseMapping
    {

        // =====================================================================
        // CONVERTION ENTRE DTOS
        // =====================================================================
        public static CloturerCaisseCreateDto ExraireCloture(this AnalyseClotureCreateDto analyse)
        {
            return new CloturerCaisseCreateDto(
            OuvertureCaisseId: analyse.OuvertureCaisseId,
            Commentaire: analyse.Commentaire,
            Billetages: analyse.Billetages
            );
        }

        // =====================================================================
        // dto -> entity
        // =====================================================================
        public static AnalyseDetailDevise ToEntity(this AnalyseDetailDeviseDto dto, int analyseClotureCaisseId)
        {
            return new AnalyseDetailDevise
            {
                AnalyseClotureCaisseId = analyseClotureCaisseId,
                Devise = dto.Devise.Trim().ToUpperInvariant(),
                SommeAlOuverture = dto.SommeAlOuverture,
                VentesEspeces = dto.VentesEspeces,
                RendusEspeces = dto.RendusEspeces,
                Attendu = dto.Attendu,
                Compte = dto.Compte,
                Ecart = dto.Ecart
            };
        }

        public static AnalyseClotureCaisse ToEntity(this AnalyseClotureCreateDto dto, int clotureCaisseId)
        {
            return new AnalyseClotureCaisse
            {
                ClotureCaisseId = clotureCaisseId,
                DateAnalyse = DateTime.UtcNow,
                NombreVentes = dto.NombreVentes,
                TotalRecu = dto.TotalRecu,
                TotalVendu = dto.TotalVendu,
                TotalRendu = dto.TotalRendu,
                Commentaire = dto.Commentaire,
                DetailsDevise = dto.DetailsDevise.Select(d => d.ToEntity(clotureCaisseId)).ToList()
            };
        }

        // =====================================================================
        // entity -> dto
        // =====================================================================

        public static AnalyseDetailDeviseDto ToDto(this AnalyseDetailDevise detail)
        {
            return new AnalyseDetailDeviseDto(
                Devise: detail.Devise,
                SommeAlOuverture: detail.SommeAlOuverture,
                VentesEspeces: detail.VentesEspeces,
                RendusEspeces: detail.RendusEspeces,
                Attendu: detail.Attendu,
                Compte: detail.Compte,
                Ecart: detail.Ecart
            );
        }

        /// <summary>
        /// Convertit une entité AnalyseClotureCaisse en un DTO AnalyseClotureResponseDto
        /// </summary>
        /// <param name="analyse"><see cref="AnalyseClotureCaisse"/> avec les données à convertir
        ///  <see cref="DetailsDevise"/> et <see cref="ClotureCaisse"/> <see cref="Billetages"/></param>
        /// <returns>le dto reponse <see cref="AnalyseClotureResponseDto"/></returns>
        public static AnalyseClotureResponseDto ToDto(this AnalyseClotureCaisse analyse)
        {
            return new AnalyseClotureResponseDto
            {
                OuvertureCaisseId = analyse.ClotureCaisse?.OuvertureCaisseId?? 0,
                CaisseId = analyse.ClotureCaisse?.OuvertureCaisse?.CaisseId?? 0,
                DateOuverture = analyse.ClotureCaisse?.OuvertureCaisse?.DateOuverture?? DateTime.MinValue,
                NombreVentes = analyse.NombreVentes,
                TotalRecu = analyse.TotalRecu,
                TotalVendu = analyse.TotalVendu,
                TotalRendu = analyse.TotalRendu,
                DetailsDevise = analyse.DetailsDevise?.Select(d => d.ToDto()).ToList()?? new List<AnalyseDetailDeviseDto>(),
                Billetages = analyse.ClotureCaisse?.Billetages.Select(b => b.ToDto())?? new List<BilletageResponseDto>(),
                Commentaire = analyse.Commentaire
            };
        }
    }
}