using Magasin.Api.Database;
using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;
using Magasin.Api.Mappings;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace Magasin.Api.Services
{
    public class CaisseService
    {
        private readonly MagasinDbContext _db;
        private readonly IConfiguration _configuration;
        private readonly TauxChangeService _tauxChangeService;

        private CurrencyConverter? _converter;

        public CaisseService(
            MagasinDbContext db,
            IConfiguration configuration,
            TauxChangeService tauxChangeService)
        {
            _db = db;
            _configuration = configuration;
            _tauxChangeService = tauxChangeService;
        }

        private async Task<CurrencyConverter> GetConverterAsync()
        {
            var lot = await _tauxChangeService.GetOrRefreshAsync();

            if (lot == null)
                throw new InvalidOperationException(
                    "Aucun lot de taux disponible.");

            if (_converter == null)
            {
                _converter = new CurrencyConverter(
                    new CurrencyMatrix(lot));

                return _converter;
            }

            if (!_converter.IsUpToDate(lot.Id))
            {
                _converter = new CurrencyConverter(
                    new CurrencyMatrix(lot));
            }

            return _converter;
        }

        public string GetDeviseCaisse()
        {
            return _configuration["CaisseSettings:DeviseCaisse"] ?? "XOF";
        }

        public async Task<List<string>> GetCurrenciesAsync()
        {
            var converter = await GetConverterAsync();

            return converter
                .CurrencyMatrix
                .GetAllCurrencies()
                .OrderBy(x => x)
                .ToList();
        }

        public async Task<ConvertResponseDto> ConvertirAsync(
            decimal montant,
            string from,
            string to)
        {
            var converter = await GetConverterAsync();
            var lotId = converter.CurrencyMatrix.LotId;
            var (rate, montantCible) = converter.Convert(montant, from, to);

            return new ConvertResponseDto(
                From: from,
                To: to,
                MontantOrigine: montant,
                MontantCible: montantCible,
                IdLot: lotId,
                Rate: rate
            );
        }
        
        // =====================================================================
        // CAISSES
        // =====================================================================

        // --- Ajouter une caisse ---
        public async Task<CaisseResponseDto> AjouterCaisseAsync(
            CaisseCreateDto dto,
            CancellationToken cancellationToken = default)
        {
            // check
            if (string.IsNullOrWhiteSpace(dto.Code))
                throw new ArgumentException("Le code est obligatoire.", nameof(dto));

            if (string.IsNullOrWhiteSpace(dto.Nom))
                throw new ArgumentException("Le nom est obligatoire.", nameof(dto));

            // map
            Caisse caisse = dto.ToEntity();

            // save
            _db.Caisses.Add(caisse);

            try
            {
                await _db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (IsUniqueConstraintViolation(ex, Constraints.IX_Caisses_Code))
            {
                throw new InvalidOperationException(
                    $"Une caisse avec le code '{caisse.Code}' existe déjà.",
                    ex);
            }

            // return
            return caisse.ToDto();
        }

        // --- Désactiver une caisse ---
        public async Task<CaisseResponseDto> DesactiverCaisseAsync(
            int caisseId,
            CancellationToken cancellationToken = default)
        {
            // query
            Caisse? caisse = await _db.Caisses
                .FirstOrDefaultAsync(c => c.Id == caisseId, cancellationToken);

            if (caisse == null)
                throw new InvalidOperationException("Cette caisse n'existe pas.");

            bool aOuvertureActive = await _db.OuverturesCaisse
                .AsNoTracking()
                .AnyAsync(
                    o => o.CaisseId == caisseId && o.ClotureCaisse == null,
                    cancellationToken);

            if (aOuvertureActive)
                throw new InvalidOperationException(
                    "Impossible de désactiver une caisse qui possède une ouverture active.");

            // update
            caisse.EstActive = false;

            await _db.SaveChangesAsync(cancellationToken);

            // return
            return caisse.ToDto();
        }

        // =====================================================================
        // HELPERS POSTGRES
        // =====================================================================

        // --- Détection violation d'unicité (23505) ---
        internal static bool IsUniqueConstraintViolation(
            DbUpdateException ex,
            string constraintName)
        {
            return ex.InnerException is PostgresException pgEx &&
                pgEx.SqlState == PostgresErrorCodes.UniqueViolation &&
                string.Equals(
                    pgEx.ConstraintName,
                    constraintName,
                    StringComparison.OrdinalIgnoreCase);
        }
    }
}