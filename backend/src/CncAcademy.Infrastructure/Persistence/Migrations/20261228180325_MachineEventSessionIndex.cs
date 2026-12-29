using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CncAcademy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class MachineEventSessionIndex : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_machine_events_SimulationSessionId",
                table: "machine_events");

            migrationBuilder.CreateIndex(
                name: "IX_machine_events_SimulationSessionId_Type",
                table: "machine_events",
                columns: new[] { "SimulationSessionId", "Type" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_machine_events_SimulationSessionId_Type",
                table: "machine_events");

            migrationBuilder.CreateIndex(
                name: "IX_machine_events_SimulationSessionId",
                table: "machine_events",
                column: "SimulationSessionId");
        }
    }
}
