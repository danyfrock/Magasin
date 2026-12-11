using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Magasin.Api.Migrations
{
    /// <inheritdoc />
    public partial class CodeBarreVenteEtCaisse : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Caisses_Code",
                table: "Caisses");

            migrationBuilder.DropColumn(
                name: "Code",
                table: "Caisses");

            migrationBuilder.AddColumn<string>(
                name: "CodeBarre",
                table: "Ventes",
                type: "text",
                nullable: false,
                defaultValueSql: "nextval('\"CodeBarreSequence\"')::text");

            migrationBuilder.AddColumn<string>(
                name: "CodeBarre",
                table: "Caisses",
                type: "text",
                nullable: false,
                defaultValueSql: "nextval('\"CodeBarreSequence\"')::text");

            migrationBuilder.Sql("""
                UPDATE "Ventes"
                SET "CodeBarre" = nextval('"CodeBarreSequence"')::text
                WHERE "CodeBarre" IS NULL OR "CodeBarre" = '';
                """);

            migrationBuilder.Sql("""
                UPDATE "Caisses"
                SET "CodeBarre" = nextval('"CodeBarreSequence"')::text
                WHERE "CodeBarre" IS NULL OR "CodeBarre" = '';
                """);

            migrationBuilder.CreateIndex(
                name: "IX_Ventes_CodeBarre",
                table: "Ventes",
                column: "CodeBarre",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Caisses_Code",
                table: "Caisses",
                column: "CodeBarre",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Ventes_CodeBarre",
                table: "Ventes");

            migrationBuilder.DropIndex(
                name: "IX_Caisses_Code",
                table: "Caisses");

            migrationBuilder.DropColumn(
                name: "CodeBarre",
                table: "Ventes");

            migrationBuilder.DropColumn(
                name: "CodeBarre",
                table: "Caisses");

            migrationBuilder.AddColumn<string>(
                name: "Code",
                table: "Caisses",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_Caisses_Code",
                table: "Caisses",
                column: "Code",
                unique: true);
        }
    }
}
