using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CncAcademy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ToolWearAndActiveTime : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CurrentDowntimeCategory",
                table: "simulation_sessions",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "CurrentDowntimeStartedAt",
                table: "simulation_sessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CuttingSpeedPct",
                table: "simulation_sessions",
                type: "integer",
                nullable: false,
                defaultValue: 100);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "PausedAt",
                table: "simulation_sessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "PausedSeconds",
                table: "simulation_sessions",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);

            migrationBuilder.AddColumn<int>(
                name: "ToolChanges",
                table: "simulation_sessions",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CurrentDowntimeCategory",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "CurrentDowntimeStartedAt",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "CuttingSpeedPct",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "PausedAt",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "PausedSeconds",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "ToolChanges",
                table: "simulation_sessions");
        }
    }
}
