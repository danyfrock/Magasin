using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Magasin.Api.Database;
using Magasin.Api.Database.Constants;
using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;
using Magasin.Api.Mappings;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;

namespace Magasin.Api.Services
{
    public class SessionCaisseService
    {
        private readonly MagasinDbContext _db;
        private readonly CaisseService _caisseService;

        public SessionCaisseService(MagasinDbContext db, CaisseService caisseService)
        {
            _db = db;
            _caisseService = caisseService;
        }

        // =====================================================================
        // OUVERTURES
        // =====================================================================

        // --- Ouvrir une caisse ---
        public async Task<OuvertureCaisseResponseDto> OuvrirAsync(
            OuvrirCaisseCreateDto dto,
            CancellationToken cancellationToken = default)
        {
            // check
            if (dto.CaisseId is null)
                throw new ArgumentException("CaisseId est obligatoire pour ouvrir une caisse.", nameof(dto));

            if (dto.Billetages.Any(b => b.Quantite <= 0 || b.ValeurFaciale <= 0 || string.IsNullOrWhiteSpace(b.Devise)))
                throw new ArgumentException("Le billetage contient une valeur invalide.", nameof(dto));

            int caisseId = dto.CaisseId!.Value;

            // transaction
            await using IDbContextTransaction transaction =
                await _db.Database.BeginTransactionAsync(
                    IsolationLevel.Serializable,
                    cancellationToken);

            try
            {
                // check métier
                Caisse? caisse = await _db.Caisses
                    .AsNoTracking()
                    .FirstOrDefaultAsync(
                        c => c.Id == caisseId && c.EstActive,
                        cancellationToken);

                if (caisse == null)
                    throw new InvalidOperationException("Cette caisse n'existe pas ou est inactive.");

                // map & save
                OuvertureCaisse ouverture = dto.ToEntity(DateTime.UtcNow);
                _db.OuverturesCaisse.Add(ouverture);

                await _db.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);

                // return
                return ouverture.ToDto();
            }
            catch (DbUpdateException ex) when (IsSerializationFailure(ex))
            {
                await transaction.RollbackAsync(cancellationToken);
                throw new InvalidOperationException(
                    "Une ouverture a été créée simultanément. Actualisez et réessayez.",
                    ex);
            }
            catch (DbUpdateException ex)
            when (CaisseService.IsUniqueConstraintViolation(ex, Constraints.IX_OuverturesCaisse_CaisseId_Active))
            {
                await transaction.RollbackAsync(cancellationToken);

                throw new InvalidOperationException(
                    "Cette caisse possède déjà une ouverture active.",
                    ex);
            }

        }

        // --- Toutes les ouvertures ---
        public async Task<IEnumerable<OuvertureCaisseResponseDto>> GetAllOuverturesAsync(
            int? limit = null,
            CancellationToken cancellationToken = default)
        {
            // query
            List<OuvertureCaisse> ouvertures = await _db.OuverturesCaisse
                .AsNoTracking()
                .Include(o => o.Billetages)
                .Include(o => o.ClotureCaisse)
                .OrderByDescending(o => o.DateOuverture)
                .Take(limit?? 1000)
                .ToListAsync(cancellationToken);

            // return
            return ouvertures.Select(o => o.ToDto()).ToList();
        }

        // --- Ouverture active d'une caisse ---
        public async Task<OuvertureCaisseResponseDto?> GetSingleOuvertAsync(
            int caisseId,
            CancellationToken cancellationToken = default)
        {
            // query
            OuvertureCaisse? ouverture = await _db.OuverturesCaisse
                .AsNoTracking()
                .Include(o => o.Billetages)
                .Include(o => o.ClotureCaisse)
                .FirstOrDefaultAsync(
                    o => o.CaisseId == caisseId && o.ClotureCaisse == null,
                    cancellationToken);


            // return
            return ouverture?.ToDto();
        }

        // --- Ajouter des billetages à l'ouverture active ---
        public async Task<OuvertureCaisseResponseDto> AjouterBilletagesOuvertureAsync(
            int ouvertureCaisseId,
            IEnumerable<BilletageCreateDto> billetages,
            CancellationToken cancellationToken = default)
        {
            List<BilletageCreateDto> lignes = billetages?.ToList() ?? [];

            ValiderBilletages(lignes);

            OuvertureCaisse ouverture = await ChargerOuvertureAsync(
                ouvertureCaisseId,
                cancellationToken);

            foreach (var groupe in lignes.GroupBy(b => (
                Devise: b.Devise.Trim().ToUpperInvariant(),
                ValeurFaciale: b.ValeurFaciale)))
            {
                int quantiteAjoutee = groupe.Sum(x => x.Quantite);

                DetailBilletage? existant = ouverture.Billetages.FirstOrDefault(b =>
                    b.Devise == groupe.Key.Devise &&
                    b.ValeurFaciale == groupe.Key.ValeurFaciale);

                if (existant != null)
                {
                    existant.Quantite += quantiteAjoutee;
                }
                else
                {
                    ouverture.Billetages.Add(new DetailBilletage
                    {
                        Devise = groupe.Key.Devise,
                        ValeurFaciale = groupe.Key.ValeurFaciale,
                        Quantite = quantiteAjoutee
                    });
                }
            }

            await _db.SaveChangesAsync(cancellationToken);

            return ouverture.ToDto();
        }

        // --- Retirer des billetages de l'ouverture active (tout-ou-rien) ---
        public async Task<OuvertureCaisseResponseDto> RetirerBilletagesOuvertureAsync(
            int ouvertureCaisseId,
            IEnumerable<BilletageCreateDto> billetages,
            CancellationToken cancellationToken = default)
        {
            List<BilletageCreateDto> lignes = billetages?.ToList() ?? [];

            ValiderBilletages(lignes);

            OuvertureCaisse ouverture = await ChargerOuvertureAsync(
                ouvertureCaisseId,
                cancellationToken);

            List<(DetailBilletage Cible, int QuantiteARetirer)> operations = [];

            foreach (var groupe in lignes.GroupBy(b => (
                Devise: b.Devise.Trim().ToUpperInvariant(),
                ValeurFaciale: b.ValeurFaciale)))
            {
                int quantiteDemandee = groupe.Sum(x => x.Quantite);

                DetailBilletage? existant = ouverture.Billetages.FirstOrDefault(b =>
                    b.Devise == groupe.Key.Devise &&
                    b.ValeurFaciale == groupe.Key.ValeurFaciale);

                if (existant == null)
                    throw new InvalidOperationException(
                        $"Aucun billetage {groupe.Key.ValeurFaciale} {groupe.Key.Devise} présent sur cette ouverture.");

                if (existant.Quantite < quantiteDemandee)
                    throw new InvalidOperationException(
                        $"Quantité insuffisante pour {groupe.Key.ValeurFaciale} {groupe.Key.Devise} (disponible : {existant.Quantite}, demandé : {quantiteDemandee}).");

                operations.Add((existant, quantiteDemandee));
            }

            foreach ((DetailBilletage cible, int quantiteARetirer) in operations)
            {
                cible.Quantite -= quantiteARetirer;

                if (cible.Quantite == 0)
                {
                    ouverture.Billetages.Remove(cible);
                    _db.DetailsBilletage.Remove(cible);
                }
            }

            await _db.SaveChangesAsync(cancellationToken);

            return ouverture.ToDto();
        }

        private static void ValiderBilletages(IEnumerable<BilletageCreateDto> billetages)
        {
            if (billetages.Any(b =>
                b.Quantite <= 0 ||
                b.ValeurFaciale <= 0 ||
                string.IsNullOrWhiteSpace(b.Devise)))
            {
                throw new ArgumentException(
                    "Le billetage contient une valeur invalide.",
                    nameof(billetages));
            }
        }

        private async Task<OuvertureCaisse> ChargerOuvertureAsync(
            int ouvertureCaisseId,
            CancellationToken cancellationToken,
            bool inclureVentes = false)
        {
            IQueryable<OuvertureCaisse> query = _db.OuverturesCaisse
                .Include(o => o.Billetages);

            if (inclureVentes)
            {
                query = query
                    .Include(o => o.Ventes.Where(v => v.EstFinalisee))
                        .ThenInclude(v => v.Lignes)
                    .Include(o => o.Ventes.Where(v => v.EstFinalisee))
                        .ThenInclude(v => v.Paiements);
            }

            OuvertureCaisse? ouverture = await query
                .FirstOrDefaultAsync(
                    o => o.Id == ouvertureCaisseId
                        && o.ClotureCaisse == null
                        && o.Caisse.EstActive,
                    cancellationToken);

            return ouverture ?? throw new InvalidOperationException(
                "Cette ouverture active n'existe pas.");
        }

        // =====================================================================
        // CLOTURES
        // =====================================================================

        // --- Clôturer une caisse ---
        internal async Task<ClotureCaisseResponseDto> CloturerCaisseAsync(
            CloturerCaisseCreateDto dto,
            CancellationToken cancellationToken = default)
        {
            // check
            ValiderBilletages(dto.Billetages);

            OuvertureCaisse? ouverture = await ChargerOuvertureAsync(dto.OuvertureCaisseId, cancellationToken);

            // map
            ClotureCaisse cloture = dto.ToEntity();
            cloture.OuvertureCaisse = ouverture;

            // save
            _db.CloturesCaisse.Add(cloture);
            ouverture.EstOuverte = false;

            try
            {
                await _db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex)
                when (IsCheckConstraintViolation(
                        ex,
                        Constraints.CK_DetailBilletage_OuvertureOrCloture))
            {
                throw new InvalidOperationException(
                    "Le billetage doit être rattaché à une ouverture ou une clôture.",
                    ex);
            }

            // return
            return cloture.ToDto();
        }

        // --- Toutes les clôtures ---
        public async Task<IEnumerable<ClotureCaisseResponseDto>> GetAllCloturesAsync(
            CancellationToken cancellationToken = default,
            int? limit = null)
        {
            // query
            List<ClotureCaisse> clotures = await _db.CloturesCaisse
                .AsNoTracking()
                .Include(c => c.OuvertureCaisse)
                    .ThenInclude(o => o.Billetages)
                .Include(c => c.Billetages)
                .OrderByDescending(c => c.DateCloture)
                .Take(limit?? 1000)
                .ToListAsync(cancellationToken);

            // return
            return clotures.Select(c => c.ToDto()).ToList();
        }

        // --- Dernière clôture d'une caisse ---
        public async Task<ClotureCaisseResponseDto?> GetDerniereClotureAsync(
            int caisseId,
            CancellationToken cancellationToken = default)
        {
            // query
            ClotureCaisse? cloture = await _db.CloturesCaisse
                .AsNoTracking()
                .Include(c => c.OuvertureCaisse)
                    .ThenInclude(o => o.Billetages)
                .Include(c => c.Billetages)
                .Where(c => c.OuvertureCaisse.CaisseId == caisseId)
                .FirstOrDefaultAsync(cancellationToken);

            // return
            return cloture?.ToDto();
        }

        // =====================================================================
        // ANALYSES
        // =====================================================================
        public async Task<AnalyseClotureCreateDto> AnalyserClotureAsync(
            CloturerCaisseCreateDto dto,
            CancellationToken cancellationToken = default)
        {
            // prepare
            OuvertureCaisse ouverture = await ChargerOuvertureAsync(dto.OuvertureCaisseId, cancellationToken, inclureVentes: true);
            ValiderBilletages(dto.Billetages);

            AnalyseClotureCreateDto analyse = new()
            {
                OuvertureCaisseId = ouverture.Id,
                CaisseId = ouverture.CaisseId,
                DateOuverture = ouverture.DateOuverture,
                NombreVentes = ouverture.Ventes.Count(v => v.EstFinalisee),
                TotalRecu = ouverture.Ventes.Where(v => v.EstFinalisee).Sum(v => v.Paiements.Where(p => p.Montant > 0).Sum(p => p.Montant)),
                TotalVendu = ouverture.Ventes.Where(v => v.EstFinalisee).Sum(v => v.Lignes.Sum(l => l.PrixUnitaire * l.Quantite)),

                TotalRendu = Math.Abs(
                    ouverture.Ventes
                        .Where(v => v.EstFinalisee)
                        .Sum(v => v.Paiements
                            .Where(p => p.Montant < 0)
                            .Sum(p => p.Montant))),

                DetailsDevise = await AnalyseDetailParDeviseAsync(ouverture, dto.Billetages),
                Billetages = dto.Billetages.ToList(),

                Commentaire = dto.Commentaire
            };
            return analyse;
        }

        private async Task<IEnumerable<AnalyseDetailDeviseDto>> AnalyseDetailParDeviseAsync(OuvertureCaisse ouverture, IEnumerable<BilletageCreateDto> billetages)
        {
            IEnumerable<string> devises = await _caisseService.GetCurrenciesAsync();
            return devises.Select(devise => AnalyseDetailParDevise(ouverture, billetages, devise))
            .Where(x => x.Any())
            .SelectMany(x => x).ToList();
        }

        private IEnumerable<AnalyseDetailDeviseDto> AnalyseDetailParDevise(OuvertureCaisse ouverture, IEnumerable<BilletageCreateDto> billetages, string devise)
        {
            IEnumerable<DetailBilletage> billetagesOuverture = ouverture.Billetages.Where(b => b.Devise == devise);
            IEnumerable<LignePaiement> paiementsDevise = ouverture.Ventes
                    .Where(v => v.EstFinalisee)
                    .SelectMany(v => v.Paiements)
                    .Where(p => p.MoyenPaiement == MoyensPaiement.Especes && p.Devise == devise);

            decimal ventesEspeces = paiementsDevise.Where(p => p.Montant > 0).Sum(p => p.MontantOriginal ?? p.Montant);
            decimal rendusEspeces = paiementsDevise.Where(p => p.Montant < 0).Sum(p => p.MontantOriginal ?? p.Montant);
            decimal sommeAlOuverture = billetagesOuverture.Sum(b => b.Quantite * b.ValeurFaciale);
            decimal compteDevise = billetages.Where(b => b.Devise == devise).Sum(b => b.Quantite * b.ValeurFaciale);
            decimal attendu = sommeAlOuverture + ventesEspeces + rendusEspeces;

            return new List<AnalyseDetailDeviseDto>
            {
                new AnalyseDetailDeviseDto(
                    Devise: devise,
                    SommeAlOuverture: sommeAlOuverture,
                    VentesEspeces: ventesEspeces,
                    RendusEspeces: rendusEspeces,
                    Attendu: attendu,
                    Compte: compteDevise,
                    Ecart: compteDevise - attendu
                )
            };
        }

        // =====================================================================
        // HELPERS POSTGRES
        // =====================================================================
        // --- Détection conflit sérialisation (40001) ---
        private static bool IsSerializationFailure(DbUpdateException ex)
        {
            return ex.InnerException is PostgresException pgEx &&
                   pgEx.SqlState == PostgresErrorCodes.SerializationFailure;
        }

        private static bool IsCheckConstraintViolation(
            DbUpdateException ex,
            string constraintName)
        {
            return ex.InnerException is PostgresException pgEx &&
                pgEx.SqlState == PostgresErrorCodes.CheckViolation &&
                string.Equals(
                    pgEx.ConstraintName,
                    constraintName,
                    StringComparison.OrdinalIgnoreCase);
        }
    }
}