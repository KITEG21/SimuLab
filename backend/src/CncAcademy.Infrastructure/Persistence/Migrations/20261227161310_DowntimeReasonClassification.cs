using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CncAcademy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DowntimeReasonClassification : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_downtime_records_MachineId",
                table: "downtime_records");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ClassifiedAt",
                table: "downtime_records",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ClassifiedByUserId",
                table: "downtime_records",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReasonCode",
                table: "downtime_records",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_downtime_records_MachineId_StartedAt",
                table: "downtime_records",
                columns: new[] { "MachineId", "StartedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_downtime_records_MachineId_StartedAt",
                table: "downtime_records");

            migrationBuilder.DropColumn(
                name: "ClassifiedAt",
                table: "downtime_records");

            migrationBuilder.DropColumn(
                name: "ClassifiedByUserId",
                table: "downtime_records");

            migrationBuilder.DropColumn(
                name: "ReasonCode",
                table: "downtime_records");

            migrationBuilder.CreateIndex(
                name: "IX_downtime_records_MachineId",
                table: "downtime_records",
                column: "MachineId");
        }
    }
}
