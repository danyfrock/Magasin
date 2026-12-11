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
        private readonly JournalService journalService;

        private CurrencyConverter? _converter;

        public CaisseService(
            MagasinDbContext db,
            IConfiguration configuration,
            TauxChangeService tauxChangeService,
            JournalService journalService)
        {
            _db = db;
            _configuration = configuration;
            _tauxChangeService = tauxChangeService;
            this.journalService = journalService;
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
        
        // --- Lister les caisses ---
        public async Task<List<CaisseResponseDto>> GetAllCaissesAsync(
            CancellationToken cancellationToken = default)
        {
            return await _db.Caisses
                .AsNoTracking()
                .Select(c => c.ToDto())
                .ToListAsync(cancellationToken);
        }

        public async Task<CaisseResponseDto> ModifierCaisseAsync(
            CaisseCreateDto dto)
        {
            // check
            if (string.IsNullOrWhiteSpace(dto.CodeBarre))
                throw new ArgumentException("Le code est obligatoire.", nameof(dto));
            if (string.IsNullOrWhiteSpace(dto.Nom))
                throw new ArgumentException("Le nom est obligatoire.", nameof(dto));

            // action
            Caisse? caisse = _db.Caisses
                .FirstOrDefault(c => c.CodeBarre == dto.CodeBarre);
            if (caisse == null)
                throw new InvalidOperationException("Cette caisse n'existe pas.");
            string anciennesValeurs =$"Code-barres : {caisse.CodeBarre}, Nom : {caisse.Nom}, Active : {caisse.EstActive}";
            caisse.Nom = dto.Nom;
            caisse.EstActive = dto.EstActive;

            // enregistre/return
            await _db.SaveChangesAsync();
                        await journalService.LogAsync(
                action: "Modification",
                typeEntite: "Caisse",
                entiteId: caisse.Id,
                anciennesValeurs: anciennesValeurs,
                nouvellesValeurs: $"Code-barres : {caisse.CodeBarre}, Nom : {caisse.Nom}, Active : {caisse.EstActive}");
            return caisse.ToDto();
        }

        // --- Ajouter une caisse ---
        public async Task<CaisseResponseDto> AjouterCaisseAsync(
            CaisseCreateDto dto,
            CancellationToken cancellationToken = default)
        {
            // check
            if (!string.IsNullOrWhiteSpace(dto.CodeBarre))
                throw new ArgumentException("Le code devrait etre vide.", nameof(dto));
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
                    $"Une caisse avec le code '{caisse.CodeBarre}' existe déjà.",
                    ex);
            }

            // return
            await journalService.LogAsync(
                action: "Création",
                typeEntite: "Caisse",
                entiteId: caisse.Id,
                nouvellesValeurs: $"Code-barres : {caisse.CodeBarre}, Nom : {caisse.Nom}, Active : {caisse.EstActive}");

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

            bool etaitActive = caisse.EstActive;

            // update
            caisse.EstActive = false;

            await _db.SaveChangesAsync(cancellationToken);

            await journalService.LogAsync(
                action: "Désactivation",
                typeEntite: "Caisse",
                entiteId: caisse.Id,
                anciennesValeurs: $"Code-barres : {caisse.CodeBarre}, Nom : {caisse.Nom}, Active : {etaitActive}",
                nouvellesValeurs: $"Code-barres : {caisse.CodeBarre}, Nom : {caisse.Nom}, Active : {caisse.EstActive}");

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