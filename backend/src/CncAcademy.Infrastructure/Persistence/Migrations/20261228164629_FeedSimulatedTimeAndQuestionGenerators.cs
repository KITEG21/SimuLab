using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CncAcademy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class FeedSimulatedTimeAndQuestionGenerators : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "CurrentDowntimeStartedSimSeconds",
                table: "simulation_sessions",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "FeedPct",
                table: "simulation_sessions",
                type: "integer",
                nullable: false,
                defaultValue: 100);

            migrationBuilder.AddColumn<double>(
                name: "SimulatedSeconds",
                table: "simulation_sessions",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<int>(
                name: "SimulationSpeed",
                table: "simulation_sessions",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<string>(
                name: "Generator",
                table: "assessment_questions",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CurrentDowntimeStartedSimSeconds",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "FeedPct",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "SimulatedSeconds",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "SimulationSpeed",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "Generator",
                table: "assessment_questions");
        }
    }
}
