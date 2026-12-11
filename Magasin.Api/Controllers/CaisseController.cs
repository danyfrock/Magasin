using Magasin.Api.Database.Enums;
using Magasin.Api.Dtos;
using Magasin.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Magasin.Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CaisseController : ControllerBase
    {
        private readonly CaisseService _caisseService;
        private readonly SessionCaisseService _sessionCaisseService;
        private readonly SaveAnalyseService _saveAnalyseService;

        public CaisseController(
            CaisseService caisseService,
            SessionCaisseService sessionCaisseService,
            SaveAnalyseService saveAnalyseService)
        {
            _caisseService = caisseService;
            _sessionCaisseService = sessionCaisseService;
            _saveAnalyseService = saveAnalyseService;
        }

        // =====================================================================
        // DEVISES & CONVERSION
        // =====================================================================

        [HttpGet("devise")]
        public IActionResult GetDevise()
        {
            return Ok(new { DeviseCaisse = _caisseService.GetDeviseCaisse() });
        }

        [HttpGet("currencies")]
        public async Task<IActionResult> GetCurrencies()
        {
            var currencies = await _caisseService.GetCurrenciesAsync();
            return Ok(currencies);
        }

        [HttpGet("convertir")]
        public async Task<IActionResult> Convertir([FromQuery] decimal montant, [FromQuery] string from, [FromQuery] string to)
        {
            var resultat = await _caisseService.ConvertirAsync(montant, from, to);
            return Ok(resultat);
        }

        // =====================================================================
        // CAISSES
        // =====================================================================

        [HttpGet]
        public async Task<IActionResult> GetAllCaisses(CancellationToken cancellationToken)
        {
            var caisses = await _caisseService.GetAllCaissesAsync(cancellationToken);
            return Ok(caisses);
        }

        [Authorize(Roles = $"{nameof(RoleEnum.Admin)}")]
        [HttpPost]
        [HttpPost("ajouter")]
        public async Task<IActionResult> AjouterCaisse([FromBody] CaisseCreateDto dto)
        {
            var caisse = await _caisseService.AjouterCaisseAsync(dto);
            return Ok(caisse);
        }

        [Authorize(Roles = $"{nameof(RoleEnum.Admin)}")]
        [HttpPost("modifier")]
        public async Task<IActionResult> ModifierCaisse([FromBody] CaisseCreateDto dto)
        {
            var caisse = await _caisseService.ModifierCaisseAsync(dto);
            return Ok(caisse);
        }


        [Authorize(Roles = $"{nameof(RoleEnum.Admin)}")]
        [HttpPatch("{caisseId:int}/desactiver")]
        public async Task<IActionResult> DesactiverCaisse(int caisseId)
        {
            var caisse = await _caisseService.DesactiverCaisseAsync(caisseId);
            return Ok(caisse);
        }

        // =====================================================================
        // OUVERTURES & MOUVEMENTS DE MONNAIE
        // =====================================================================

        [Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Caissier)}")]
        [HttpPost("ouvertures")]
        public async Task<IActionResult> Ouvrir([FromBody] OuvrirCaisseCreateDto dto)
        {
            var ouverture = await _sessionCaisseService.OuvrirAsync(dto);
            return Ok(ouverture);
        }

        [HttpGet("ouvertures")]
        public async Task<IActionResult> GetAllOuvertures()
        {
            var ouvertures = await _sessionCaisseService.GetAllOuverturesAsync();
            return Ok(ouvertures);
        }

        [HttpGet("{caisseId:int}/ouverture-active")]
        public async Task<IActionResult> GetOuvertureActive(int caisseId)
        {
            var ouverture = await _sessionCaisseService.GetSingleOuvertAsync(caisseId);
            return ouverture is null ? NotFound() : Ok(ouverture);
        }


        [Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Caissier)}")]
        [HttpPost("ouvertures/{ouvertureCaisseId:int}/billetages/entree")]
        public async Task<IActionResult> AjouterBilletages(
            int ouvertureCaisseId,
            [FromBody] IEnumerable<BilletageCreateDto> billetages)
        {
            var ouverture = await _sessionCaisseService.AjouterBilletagesOuvertureAsync(ouvertureCaisseId, billetages);
            return Ok(ouverture);
        }

        [Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Caissier)}")]
        [HttpPost("ouvertures/{ouvertureCaisseId:int}/billetages/sortie")]
        public async Task<IActionResult> RetirerBilletages(
            int ouvertureCaisseId,
            [FromBody] IEnumerable<BilletageCreateDto> billetages)
        {
            var ouverture = await _sessionCaisseService.RetirerBilletagesOuvertureAsync(ouvertureCaisseId, billetages);
            return Ok(ouverture);
        }

        // =====================================================================
        // CLOTURES & ANALYSES
        // =====================================================================

        [HttpPost("analyses/calculer")]
        public async Task<IActionResult> AnalyserCloture([FromBody] CloturerCaisseCreateDto dto)
        {
            var analyse = await _sessionCaisseService.AnalyserClotureAsync(dto);
            return Ok(analyse);
        }


        [Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Caissier)}")]
        [HttpPost("analyses/valider-et-cloturer")]
        public async Task<IActionResult> SaveAnalyse([FromBody] AnalyseClotureCreateDto analyse)
        {
            var cloture = await _saveAnalyseService.SaveAnalyseAsync(analyse);
            return Ok(cloture);
        }

        [HttpGet("analyses")]
        public async Task<IActionResult> GetAllAnalyses()
        {
            var analyses = await _saveAnalyseService.GetAllAnalysesAsync();
            return Ok(analyses);
        }

        [HttpGet("analyses/dernieres")]
        public async Task<IActionResult> GetAllLastAnalyses()
        {
            var analyses = await _saveAnalyseService.GetAllLastAnalysesAsync();
            return Ok(analyses);
        }

        [HttpGet("{caisseId:int}/analyses")]
        public async Task<IActionResult> GetAnalysesByCaisse(int caisseId)
        {
            var analyses = await _saveAnalyseService.GetAnalysesByCaisseAsync(caisseId);
            return Ok(analyses);
        }

        [HttpGet("ouvertures/{ouvertureCaisseId:int}/analyse")]
        public async Task<IActionResult> GetAnalyseByOuverture(int ouvertureCaisseId)
        {
            var analyse = await _saveAnalyseService.GetAnalyseByOuvertureAsync(ouvertureCaisseId);
            return analyse is null ? NotFound() : Ok(analyse);
        }

        [HttpGet("clotures")]
        public async Task<IActionResult> GetAllClotures()
        {
            var clotures = await _sessionCaisseService.GetAllCloturesAsync();
            return Ok(clotures);
        }

        [HttpGet("{caisseId:int}/cloture-derniere")]
        public async Task<IActionResult> GetDerniereCloture(int caisseId)
        {
            var cloture = await _sessionCaisseService.GetDerniereClotureAsync(caisseId);
            return cloture is null ? NotFound() : Ok(cloture);
        }
    }
}
