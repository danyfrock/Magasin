using Magasin.Api.Database.Entities;
using Microsoft.EntityFrameworkCore;

namespace Magasin.Api.Database;

public class MagasinDbContext : DbContext
{
    public MagasinDbContext(DbContextOptions<MagasinDbContext> options)
        : base(options)
    {
    }
    private const string CodeBarreSequence = "CodeBarreSequence";
    private string CodeBarreDefaultSql => $"nextval('\"{CodeBarreSequence}\"')::text";

    public DbSet<Produit> Produits { get; set; }
    public DbSet<Vente> Ventes { get; set; }
    public DbSet<Stock> Stocks { get; set; }
    public DbSet<Image> Images { get; set; }

    public DbSet<LigneVente> LignesVente { get; set; }

    public DbSet<LignePaiement> LignesPaiement { get; set; }

    public DbSet<Utilisateur> Utilisateurs { get; set; }
    public DbSet<Journal> Journaux { get; set; }
    public DbSet<LotTaux> LotsTaux { get; set; }
    public DbSet<TauxChange> TauxChanges { get; set; }
    public DbSet<PotCommun> PotsCommuns { get; set; }
    public DbSet<Caisse> Caisses { get; set; }
    public DbSet<OuvertureCaisse> OuverturesCaisse { get; set; }
    public DbSet<ClotureCaisse> CloturesCaisse { get; set; }
    public DbSet<DetailBilletage> DetailsBilletage { get; set; }
    public DbSet<AnalyseClotureCaisse> AnalysesClotureCaisse { get; set; }
    public DbSet<AnalyseDetailDevise> AnalysesDetailDevise { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasSequence<long>(CodeBarreSequence)
            .StartsAt(200000000001)
            .IncrementsBy(1);

        modelBuilder.Entity<Produit>()
            .Property(p => p.CodeBarre)
            .HasDefaultValueSql(CodeBarreDefaultSql)
            .ValueGeneratedOnAdd();

        modelBuilder.Entity<Produit>()
            .HasIndex(p => p.CodeBarre)
            .IsUnique();

        modelBuilder.Entity<Stock>()
            .HasOne(s => s.Produit)
            .WithMany()
            .HasForeignKey(s => s.IdProduit)
            .OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Stock>()
            .HasIndex(s => s.IdProduit)
            .IsUnique();
        modelBuilder.Entity<Utilisateur>()
            .HasIndex(u => u.Username)
            .IsUnique();

        // Ventes
        modelBuilder.Entity<Vente>()
            .Property(v => v.CodeBarre)
            .HasDefaultValueSql(CodeBarreDefaultSql)
            .ValueGeneratedOnAdd();

        modelBuilder.Entity<Vente>()
            .HasIndex(v => v.CodeBarre)
            .IsUnique();

        modelBuilder.Entity<Vente>()
            .HasOne(v => v.OuvertureCaisse)
            .WithMany(o => o.Ventes)
            .HasForeignKey(v => v.OuvertureCaisseId)
            .OnDelete(DeleteBehavior.Restrict);

        // Montants monétaires
        modelBuilder.Entity<Vente>()
            .HasIndex(v => v.OuvertureCaisseId);

        modelBuilder.Entity<Vente>()
            .Property(v => v.Total)
            .HasPrecision(18, 2);

        modelBuilder.Entity<LigneVente>()
            .Property(lv => lv.PrixUnitaire)
            .HasPrecision(18, 2);

        modelBuilder.Entity<LignePaiement>()
            .Property(lp => lp.Montant)
            .HasPrecision(18, 2);

        modelBuilder.Entity<LignePaiement>()
            .Property(lp => lp.MontantOriginal)
            .HasPrecision(18, 2);

        // Taux de change
        modelBuilder.Entity<TauxChange>()
            .Property(tc => tc.Rate)
            .HasPrecision(18, 6);

        // PotCommun
        modelBuilder.Entity<PotCommun>()
            .HasOne(p => p.Utilisateur)
            .WithMany()
            .HasForeignKey(p => p.UtilisateurId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<PotCommun>()
            .HasOne(p => p.Produit)
            .WithMany()
            .HasForeignKey(p => p.ProduitId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<PotCommun>()
            .HasOne(p => p.Vente)
            .WithMany()
            .HasForeignKey(p => p.VenteId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<PotCommun>()
            .HasIndex(p => p.DateCreation);

        // Caisse & OuvertureCaisse
        modelBuilder.Entity<Caisse>()
            .HasIndex(c => c.CodeBarre)
            .HasDatabaseName(Constraints.IX_Caisses_Code)
            .IsUnique();

        modelBuilder.Entity<Caisse>()
            .Property(p => p.CodeBarre)
            .HasDefaultValueSql(CodeBarreDefaultSql)
            .ValueGeneratedOnAdd();

        modelBuilder.Entity<OuvertureCaisse>()
            .HasOne(o => o.Caisse)
            .WithMany(c => c.Ouvertures)
            .HasForeignKey(o => o.CaisseId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<OuvertureCaisse>()
            .HasIndex(o => new { o.CaisseId, o.DateOuverture });

        // ClotureCaisse (1-1 avec OuvertureCaisse)
        modelBuilder.Entity<ClotureCaisse>()
            .HasOne(c => c.OuvertureCaisse)
            .WithOne(o => o.ClotureCaisse)
            .HasForeignKey<ClotureCaisse>(c => c.OuvertureCaisseId)
            .OnDelete(DeleteBehavior.Restrict);

        // DetailBilletage (lié optionnellement à OuvertureCaisse ou ClotureCaisse)
        modelBuilder.Entity<DetailBilletage>()
            .HasOne(b => b.OuvertureCaisse)
            .WithMany(o => o.Billetages)
            .HasForeignKey(b => b.OuvertureCaisseId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<DetailBilletage>()
            .HasOne(b => b.ClotureCaisse)
            .WithMany(c => c.Billetages)
            .HasForeignKey(b => b.ClotureCaisseId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<DetailBilletage>()
            .HasIndex(b => b.OuvertureCaisseId);

        modelBuilder.Entity<DetailBilletage>()
            .HasIndex(b => b.ClotureCaisseId);

        modelBuilder.Entity<DetailBilletage>()
            .Property(b => b.ValeurFaciale)
            .HasPrecision(18, 2);

        modelBuilder.Entity<DetailBilletage>()
            .ToTable(t => t.HasCheckConstraint(
                Constraints.CK_DetailBilletage_OuvertureOrCloture,
                $@"(""{nameof(DetailBilletage.OuvertureCaisseId)}"" IS NOT NULL) <> (""{nameof(DetailBilletage.ClotureCaisseId)}"" IS NOT NULL)"));

        modelBuilder.Entity<OuvertureCaisse>()
            .HasIndex(o => o.CaisseId)
            .HasDatabaseName(Constraints.IX_OuverturesCaisse_CaisseId_Active)
            .IsUnique()
            .HasFilter($"\"{nameof(OuvertureCaisse.EstOuverte)}\" = true");


        modelBuilder.Entity<ClotureCaisse>()
            .HasOne(c => c.Analyse)
            .WithOne(a => a.ClotureCaisse)
            .HasForeignKey<AnalyseClotureCaisse>(a => a.ClotureCaisseId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<AnalyseClotureCaisse>()
            .HasIndex(a => a.ClotureCaisseId)
            .IsUnique();
            
        modelBuilder.Entity<AnalyseClotureCaisse>()
            .Property(a => a.TotalRecu)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseClotureCaisse>()
            .Property(a => a.TotalVendu)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseClotureCaisse>()
            .Property(a => a.TotalRendu)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseDetailDevise>()
            .HasOne(d => d.AnalyseClotureCaisse)
            .WithMany(a => a.DetailsDevise)
            .HasForeignKey(d => d.AnalyseClotureCaisseId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<AnalyseDetailDevise>()
            .Property(d => d.SommeAlOuverture)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseDetailDevise>()
            .Property(d => d.VentesEspeces)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseDetailDevise>()
            .Property(d => d.RendusEspeces)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseDetailDevise>()
            .Property(d => d.Attendu)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseDetailDevise>()
            .Property(d => d.Compte)
            .HasPrecision(18, 2);

        modelBuilder.Entity<AnalyseDetailDevise>()
            .Property(d => d.Ecart)
            .HasPrecision(18, 2);

    }
}