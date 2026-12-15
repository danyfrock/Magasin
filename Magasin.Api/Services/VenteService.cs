using Magasin.Api.Database;
using Magasin.Api.Database.Entities;
using Magasin.Api.Dtos;
using Magasin.Api.Mappings;
using Microsoft.EntityFrameworkCore;

namespace Magasin.Api.Services;

public class VenteService
{
    private readonly MagasinDbContext dbContext;
    private readonly JournalService journalService;

    private readonly TauxChangeService tauxChangeService;

    public VenteService(
        MagasinDbContext dbContext,
        JournalService journalService,
        TauxChangeService tauxChangeService)
    {
        this.dbContext = dbContext;
        this.journalService = journalService;
        this.tauxChangeService = tauxChangeService;
    }

    public async Task<VenteResponseDto?> GetById(int id)
    {
        var vente = await dbContext.Ventes
            .Include(v => v.Lignes)
                .ThenInclude(l => l.Produit)
            .Include(v => v.Paiements)
            .FirstOrDefaultAsync(v => v.Id == id);

        return vente?.ToDto();
    }

    public async Task<List<VenteResponseDto>> GetAll(int? limit = null)
    {
        return await dbContext.Ventes
            .Include(v => v.OuvertureCaisse)
                .ThenInclude(o => o!.Caisse)
            .Include(v => v.Lignes)
                .ThenInclude(l => l.Produit)
            .Include(v => v.Paiements)
            .Where(v => v.EstFinalisee)
            .OrderByDescending(v => v.Date)
            .Take(limit?? 1000)
            .Select(v => v.ToDto())
            .ToListAsync();
    }

    public async Task<VenteResponseDto?> Create(VenteCreateDto dto)
    {
        Vente? vente = await CreerVente(dto);

        //check
        if (vente == null)
        {
            return null;
        }
        var ouverture = await dbContext.OuverturesCaisse
            .FirstOrDefaultAsync(o => o.Id == dto.OuvertureCaisseId);
        if (!ouverture?.EstOuverte?? false)
        {
            throw new InvalidOperationException("La session de caisse est clôturée ou introuvable.");
        }


        // Décrémente les stocks
        await AjusterStocks(vente.Lignes, -1);

        dbContext.Ventes.Add(vente);
        await dbContext.SaveChangesAsync();

        await journalService.LogAsync(
            action: "Création",
            typeEntite: "Vente",
            entiteId: vente.Id,
            nouvellesValeurs: $"Total : {vente.Total}");

        return vente.ToDto();
    }

    public async Task<VenteResponseDto?> Update(int id, VenteCreateDto dto)
    {
        Vente? vente = await dbContext.Ventes
            .Include(v => v.Lignes)
            .Include(v => v.Paiements)
            .FirstOrDefaultAsync(v => v.Id == id);

        if (vente == null)
        {
            return null;
        }

        Vente? nouvelleVente = await CreerVente(dto);

        if (nouvelleVente == null)
        {
            return null;
        }

        string anciennesValeurs = $"Total : {vente.Total}";

        // 1. On remet les quantités de l'ancienne vente
        await AjusterStocks(vente.Lignes, +1);

        // 2. On applique les quantités de la nouvelle vente
        await AjusterStocks(nouvelleVente.Lignes, -1);

        // Mise à jour de la vente
        vente.Date = nouvelleVente.Date;
        vente.Total = nouvelleVente.Total;

        vente.Lignes.Clear();
        vente.Paiements.Clear();

        foreach (LigneVente ligne in nouvelleVente.Lignes)
        {
            vente.Lignes.Add(ligne);
        }

        foreach (LignePaiement paiement in nouvelleVente.Paiements)
        {
            vente.Paiements.Add(paiement);
        }

        await dbContext.SaveChangesAsync();
        await journalService.LogAsync(
            action: "Modification",
            typeEntite: "Vente",
            entiteId: vente.Id,
            anciennesValeurs: anciennesValeurs,
            nouvellesValeurs: $"Total : {vente.Total}");

        return vente.ToDto();
    }

    public async Task<bool> Delete(int id)
    {
        Vente? vente = await dbContext.Ventes
            .Include(v => v.Lignes)
            .FirstOrDefaultAsync(v => v.Id == id);

        if (vente == null)
        {
            return false;
        }

        string anciennesValeurs = $"Total : {vente.Total}";
        // On remet les quantités en stock
        await AjusterStocks(vente.Lignes, +1);

        dbContext.Ventes.Remove(vente);
        await dbContext.SaveChangesAsync();

        await journalService.LogAsync(
            action: "Suppression",
            typeEntite: "Vente",
            entiteId: vente.Id,
            anciennesValeurs: anciennesValeurs);

        return true;
    }

    private async Task<Vente?> CreerVente(VenteCreateDto dto)
    {
        List<Produit> produits = await dbContext.Produits
            .Where(p => dto.Lignes.Select(l => l.ProduitId).Contains(p.Id))
            .ToListAsync();

        return dto.ToEntity(produits);
    }

    /// <summary>
    /// Ajuste les stocks selon les lignes de vente.
    /// facteur = -1 → décrémente (vente)
    /// facteur = +1 → incrémente (annulation / suppression)
    /// </summary>
    private async Task AjusterStocks(IEnumerable<LigneVente> lignes, int facteur)
    {
        var produitIds = lignes.Select(l => l.ProduitId).Distinct().ToList();

        var stocks = await dbContext.Stocks
            .Where(s => produitIds.Contains(s.IdProduit))
            .ToListAsync();

        foreach (var ligne in lignes)
        {
            var stock = stocks.FirstOrDefault(s => s.IdProduit == ligne.ProduitId);

            if (stock != null)
            {
                stock.Quantite += ligne.Quantite * facteur;
            }
            // Si pas de stock trouvé, on ignore (ou tu peux logger)
        }
    }
}