using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Magasin.Api.Migrations
{
    /// <inheritdoc />
    public partial class AjoutAnalysesCloture : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "OuvertureCaisseId",
                table: "Ventes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "PrixAchat",
                table: "Produits",
                type: "numeric",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<DateTime>(
                name: "DateEnregistrement",
                table: "LotsTaux",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<decimal>(
                name: "PrixAchat",
                table: "LignesVente",
                type: "numeric",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AlterColumn<decimal>(
                name: "MontantOriginal",
                table: "LignesPaiement",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true,
                oldClrType: typeof(decimal),
                oldType: "numeric",
                oldNullable: true);

            migrationBuilder.CreateTable(
                name: "Caisses",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Code = table.Column<string>(type: "text", nullable: false),
                    Nom = table.Column<string>(type: "text", nullable: false),
                    EstActive = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Caisses", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OuverturesCaisse",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CaisseId = table.Column<int>(type: "integer", nullable: false),
                    DateOuverture = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    EstOuverte = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OuverturesCaisse", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OuverturesCaisse_Caisses_CaisseId",
                        column: x => x.CaisseId,
                        principalTable: "Caisses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CloturesCaisse",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Commentaire = table.Column<string>(type: "text", nullable: true),
                    OuvertureCaisseId = table.Column<int>(type: "integer", nullable: false),
                    DateCloture = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CloturesCaisse", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CloturesCaisse_OuverturesCaisse_OuvertureCaisseId",
                        column: x => x.OuvertureCaisseId,
                        principalTable: "OuverturesCaisse",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "AnalysesClotureCaisse",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ClotureCaisseId = table.Column<int>(type: "integer", nullable: false),
                    DateAnalyse = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    NombreVentes = table.Column<int>(type: "integer", nullable: false),
                    TotalRecu = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    TotalVendu = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    TotalRendu = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Commentaire = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AnalysesClotureCaisse", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AnalysesClotureCaisse_CloturesCaisse_ClotureCaisseId",
                        column: x => x.ClotureCaisseId,
                        principalTable: "CloturesCaisse",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "DetailsBilletage",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Devise = table.Column<string>(type: "text", nullable: false),
                    ValeurFaciale = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Quantite = table.Column<int>(type: "integer", nullable: false),
                    ClotureCaisseId = table.Column<int>(type: "integer", nullable: true),
                    OuvertureCaisseId = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DetailsBilletage", x => x.Id);
                    table.CheckConstraint("CK_DetailBilletage_OuvertureOrCloture", "(\"OuvertureCaisseId\" IS NOT NULL) <> (\"ClotureCaisseId\" IS NOT NULL)");
                    table.ForeignKey(
                        name: "FK_DetailsBilletage_CloturesCaisse_ClotureCaisseId",
                        column: x => x.ClotureCaisseId,
                        principalTable: "CloturesCaisse",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DetailsBilletage_OuverturesCaisse_OuvertureCaisseId",
                        column: x => x.OuvertureCaisseId,
                        principalTable: "OuverturesCaisse",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AnalysesDetailDevise",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    AnalyseClotureCaisseId = table.Column<int>(type: "integer", nullable: false),
                    Devise = table.Column<string>(type: "text", nullable: false),
                    SommeAlOuverture = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    VentesEspeces = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    RendusEspeces = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Attendu = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Compte = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Ecart = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AnalysesDetailDevise", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AnalysesDetailDevise_AnalysesClotureCaisse_AnalyseClotureCa~",
                        column: x => x.AnalyseClotureCaisseId,
                        principalTable: "AnalysesClotureCaisse",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Ventes_OuvertureCaisseId",
                table: "Ventes",
                column: "OuvertureCaisseId");

            migrationBuilder.CreateIndex(
                name: "IX_AnalysesClotureCaisse_ClotureCaisseId",
                table: "AnalysesClotureCaisse",
                column: "ClotureCaisseId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_AnalysesDetailDevise_AnalyseClotureCaisseId",
                table: "AnalysesDetailDevise",
                column: "AnalyseClotureCaisseId");

            migrationBuilder.CreateIndex(
                name: "IX_Caisses_Code",
                table: "Caisses",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CloturesCaisse_OuvertureCaisseId",
                table: "CloturesCaisse",
                column: "OuvertureCaisseId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DetailsBilletage_ClotureCaisseId",
                table: "DetailsBilletage",
                column: "ClotureCaisseId");

            migrationBuilder.CreateIndex(
                name: "IX_DetailsBilletage_OuvertureCaisseId",
                table: "DetailsBilletage",
                column: "OuvertureCaisseId");

            migrationBuilder.CreateIndex(
                name: "IX_OuverturesCaisse_CaisseId_Active",
                table: "OuverturesCaisse",
                column: "CaisseId",
                unique: true,
                filter: "\"EstOuverte\" = true");

            migrationBuilder.CreateIndex(
                name: "IX_OuverturesCaisse_CaisseId_DateOuverture",
                table: "OuverturesCaisse",
                columns: new[] { "CaisseId", "DateOuverture" });

            migrationBuilder.AddForeignKey(
                name: "FK_Ventes_OuverturesCaisse_OuvertureCaisseId",
                table: "Ventes",
                column: "OuvertureCaisseId",
                principalTable: "OuverturesCaisse",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Ventes_OuverturesCaisse_OuvertureCaisseId",
                table: "Ventes");

            migrationBuilder.DropTable(
                name: "AnalysesDetailDevise");

            migrationBuilder.DropTable(
                name: "DetailsBilletage");

            migrationBuilder.DropTable(
                name: "AnalysesClotureCaisse");

            migrationBuilder.DropTable(
                name: "CloturesCaisse");

            migrationBuilder.DropTable(
                name: "OuverturesCaisse");

            migrationBuilder.DropTable(
                name: "Caisses");

            migrationBuilder.DropIndex(
                name: "IX_Ventes_OuvertureCaisseId",
                table: "Ventes");

            migrationBuilder.DropColumn(
                name: "OuvertureCaisseId",
                table: "Ventes");

            migrationBuilder.DropColumn(
                name: "PrixAchat",
                table: "Produits");

            migrationBuilder.DropColumn(
                name: "DateEnregistrement",
                table: "LotsTaux");

            migrationBuilder.DropColumn(
                name: "PrixAchat",
                table: "LignesVente");

            migrationBuilder.AlterColumn<decimal>(
                name: "MontantOriginal",
                table: "LignesPaiement",
                type: "numeric",
                nullable: true,
                oldClrType: typeof(decimal),
                oldType: "numeric(18,2)",
                oldPrecision: 18,
                oldScale: 2,
                oldNullable: true);
        }
    }
}
