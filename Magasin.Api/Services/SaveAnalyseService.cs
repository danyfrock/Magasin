using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Transactions;
using Magasin.Api.Database;
using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;
using Magasin.Api.Mappings;
using Microsoft.EntityFrameworkCore;

namespace Magasin.Api.Services
{
    public class SaveAnalyseService
    {
        private readonly MagasinDbContext _db;
        private SessionCaisseService _sessionCaisseService;

        public SaveAnalyseService(SessionCaisseService sessionCaisseService, MagasinDbContext db)
        {
            _sessionCaisseService = sessionCaisseService;
            _db = db;
        }

        /// <summary>
        /// Enregistre une analyse de clôture de caisse dans la base de données.
        /// Cette méthode effectue les opérations suivantes :
        /// 1. Extrait les informations de clôture de caisse à partir de l'analyse
        /// 2. Démarre une transaction pour garantir l'intégrité des données
        /// 3. Clôture la caisse en utilisant le service SessionCaisseService
        /// 4. Enregistre l'analyse de clôture de caisse dans la base de données
        /// 5. Valide la transaction et retourne le DTO de réponse de la clôture
        /// </summary>
        /// <param name="analyse"><see cref="AnalyseClotureCreateDto"/>une cloture validée apres analyse</param>
        /// <returns></returns>
        public async Task<ClotureCaisseResponseDto> SaveAnalyseAsync(AnalyseClotureCreateDto analyse)
        {
            // prepare
            CloturerCaisseCreateDto clotureDto = analyse.ExraireCloture();
           await using var tx = await _db.Database.BeginTransactionAsync();

            // cloture
            ClotureCaisseResponseDto cloture = await _sessionCaisseService.CloturerCaisseAsync(clotureDto);

            // analyse
            AnalyseClotureCaisse analyseClotureCaisse = analyse.ToEntity(cloture.Id);
            _db.AnalysesClotureCaisse.Add(analyseClotureCaisse);
            await _db.SaveChangesAsync();
            await tx.CommitAsync();

            // return
            return cloture;
        }

        /// <summary>
        /// Récupère une analyse de clôture de caisse par l'identifiant de l'ouverture de caisse.
        /// Cette méthode effectue les opérations suivantes :
        /// 1. Requête la base de données pour trouver l'analyse associée à l'ouverture de caisse spécifiée
        /// 2. Inclut les détails associés à l'analyse, tels que les détails de devise et les informations de clôture de caisse
        /// 3. Convertit l'entité AnalyseClotureCaisse en un DTO AnalyseClotureResponseDto
        /// 4. Retourne le DTO de réponse de l'analyse trouvée, ou null si aucune analyse n'est trouvée pour l'ouverture de caisse spécifiée
        /// </summary>
        /// <param name="ouvertureCaisseId"></param>
        /// <param name="cancellationToken"></param>
        /// <returns></returns>
        public async Task<AnalyseClotureResponseDto?> GetAnalyseByOuvertureAsync(
            int ouvertureCaisseId,
            CancellationToken cancellationToken = default)
        {
            AnalyseClotureCaisse? analyse = await QueryAnalysesAvecDetails()
                .FirstOrDefaultAsync(
                    a => a.ClotureCaisse.OuvertureCaisseId == ouvertureCaisseId,
                    cancellationToken);

            return analyse?.ToDto();
        }

        /// <summary>
        /// Récupère toutes les analyses de clôture de caisse associées à une caisse spécifique.
        /// Cette méthode effectue les opérations suivantes :
        /// 1. Requête la base de données pour trouver toutes les analyses associées à la caisse spécifiée
        /// 2. Inclut les détails associés à chaque analyse, tels que les détails de devise et les informations de clôture de caisse
        /// 3. Trie les analyses par date d'analyse décroissante
        /// 4. Convertit chaque entité AnalyseClotureCaisse en un DTO AnalyseClotureResponseDto
        /// 5. Retourne une liste de DTOs de réponse des analyses trouvées pour la caisse spécifiée
        /// </summary>
        /// <param name="caisseId"></param>
        /// <param name="cancellationToken"></param>
        /// <returns></returns>
        public async Task<IEnumerable<AnalyseClotureResponseDto>> GetAnalysesByCaisseAsync(
            int caisseId,
            CancellationToken cancellationToken = default)
        {
            List<AnalyseClotureCaisse> analyses = await QueryAnalysesAvecDetails()
                .Where(a => a.ClotureCaisse.OuvertureCaisse.CaisseId == caisseId)
                .OrderByDescending(a => a.DateAnalyse)
                .ToListAsync(cancellationToken);

            return analyses.Select(a => a.ToDto()).ToList();
        }

        /// <summary>
        /// Récupère toutes les analyses de clôture de caisse dans la base de données.
        /// Cette méthode effectue les opérations suivantes :
        /// 1. Requête la base de données pour trouver toutes les analyses de clôture de caisse
        /// 2. Inclut les détails associés à chaque analyse, tels que les détails de devise et les informations de clôture de caisse
        /// 3. Trie les analyses par date d'analyse décroissante
        /// 4. Convertit chaque entité AnalyseClotureCaisse en un DTO AnalyseClotureResponseDto
        /// 5. Retourne une liste de DTOs de réponse de toutes les analyses trouvées
        /// </summary>
        /// <param name="cancellationToken"></param>
        /// <returns></returns>
        public async Task<IEnumerable<AnalyseClotureResponseDto>> GetAllAnalysesAsync(
            CancellationToken cancellationToken = default)
        {
            List<AnalyseClotureCaisse> analyses = await QueryAnalysesAvecDetails()
                .OrderByDescending(a => a.DateAnalyse)
                .ToListAsync(cancellationToken);

            return analyses.Select(a => a.ToDto()).ToList();
        }

        /// <summary>
        /// Récupère les dernières analyses de clôture de caisse pour chaque caisse dans la base de données.
        /// Cette méthode effectue les opérations suivantes :
        /// 1. Requête la base de données pour trouver les identifiants des dernières analyses pour chaque caisse
        /// 2. Requête la base de données pour récupérer les entités AnalyseClotureCaisse correspondantes aux identifiants trouvés
        /// 3. Inclut les détails associés à chaque analyse, tels que les détails de devise et les informations de clôture de caisse
        /// 4. Trie les analyses par identifiant de caisse
        /// 5. Convertit chaque entité AnalyseClotureCaisse en un DTO AnalyseClotureResponseDto
        /// 6. Retourne une liste de DTOs de réponse des dernières analyses trouvées pour chaque caisse
        /// </summary>
        /// <returns></returns>
        public async Task<IEnumerable<AnalyseClotureResponseDto>> GetAllLastAnalysesAsync()
        {
            IEnumerable<int> derniersIds = await _db.AnalysesClotureCaisse
                .AsNoTracking()
                .GroupBy(a => a.ClotureCaisse.OuvertureCaisse.CaisseId)
                .Select(g => g.Max(a => a.Id))
                .ToListAsync();

            List<AnalyseClotureCaisse> analyses = await QueryAnalysesAvecDetails()
                .Where(a => derniersIds.Contains(a.Id))
                .OrderBy(a => a.ClotureCaisse.OuvertureCaisse.CaisseId)
                .ToListAsync();

            return analyses.Select(a => a.ToDto()).ToList();
        }

        /// <summary>
        /// Construit une requête IQueryable pour récupérer les analyses de clôture de caisse avec leurs détails associés.
        /// Cette méthode inclut les entités associées telles que les détails de devise, les informations de clôture de caisse et les informations d'ouverture de caisse.
        /// </summary>
        /// <returns></returns>
        private IQueryable<AnalyseClotureCaisse> QueryAnalysesAvecDetails()
        {
            return _db.AnalysesClotureCaisse
                .AsNoTracking()
                .Include(a => a.DetailsDevise)
                .Include(a => a.ClotureCaisse)
                    .ThenInclude(c => c.OuvertureCaisse)
                .Include(a => a.ClotureCaisse)
                    .ThenInclude(c => c.Billetages);
        }
    }//classe
}//namespace