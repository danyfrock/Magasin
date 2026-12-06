using Magasin.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Magasin.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Magasin.Api.Database.Enums;

namespace Magasin.Api.Controllers;

[Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Magasinier)}")]
[ApiController]
[Route("api/produits")]
public class ProduitController : ControllerBase
{
    private readonly ProduitService produitService;

    public ProduitController(ProduitService produitService)
    {
        this.produitService = produitService;
    }

    [HttpGet("id/{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var produit = await produitService.GetById(id); // selon le nom exact dans ProduitService

        if (produit == null)
        {
            return NotFound();
        }

        return Ok(produit);
    }

    [HttpGet("{codeBarre}")]
    public async Task<IActionResult> GetByCodeBarre(string codeBarre)
    {
        var produit = await produitService.GetByCodeBarre(codeBarre);

        if (produit == null)
        {
            return NotFound();
        }

        return Ok(produit);
    }
    
    [Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Magasinier)}")]
    [HttpPost]
    public async Task<IActionResult> Create(ProduitCreateDto produit)
    {
        ProduitResponseDto created = await produitService.Create(produit);

        return Ok(created);
    }

    [Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Magasinier)}")]
    [HttpPut]
    public async Task<IActionResult> Update(ProduitResponseDto produit)
    {
        ProduitResponseDto? updated = await produitService.Update(produit);

        if (updated == null)
        {
            return NotFound();
        }

        return Ok(updated);
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        IEnumerable<ProduitResponseDto> produits = await produitService.GetAll();

        return Ok(produits);
    }

    [Authorize(Roles = $"{nameof(RoleEnum.Admin)},{nameof(RoleEnum.Magasinier)}")]
    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(int id)
    {
        bool deleted = await produitService.Delete(id);

        if (!deleted)
        {
            return NotFound();
        }

        return NoContent();
    }

    [HttpGet("search")]
    public async Task<IActionResult> SearchByText([FromQuery] string texte)
    {
        List<ProduitResponseDto> produits = await produitService.GetByText(texte);

        return Ok(produits);
    }

    [HttpGet("smart-search")]
    public async Task<IActionResult> SmartSearch(
        [FromQuery] string? texte,
        [FromQuery] string texteIntelligent,
        [FromQuery] int topN = 20)
    {
        List<ProduitResponseDto> produits = await produitService.SmartSearch(
            texte,
            texteIntelligent,
            topN);

        return Ok(produits);
    }

}