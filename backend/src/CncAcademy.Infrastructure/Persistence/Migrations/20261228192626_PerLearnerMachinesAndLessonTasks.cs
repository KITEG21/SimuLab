using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CncAcademy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PerLearnerMachinesAndLessonTasks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_simulation_sessions_ActiveMachineId",
                table: "simulation_sessions");

            migrationBuilder.DropIndex(
                name: "IX_simulation_sessions_UserId",
                table: "simulation_sessions");

            migrationBuilder.AddColumn<string>(
                name: "MachineState",
                table: "simulation_sessions",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                // Existing sessions get a valid enum value; active ones are refreshed by the next event.
                defaultValue: "Idle");

            migrationBuilder.CreateTable(
                name: "lesson_task_progress",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    LessonId = table.Column<Guid>(type: "uuid", nullable: false),
                    TaskKey = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Attempts = table.Column<int>(type: "integer", nullable: false),
                    SolvedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_lesson_task_progress", x => x.Id);
                    table.ForeignKey(
                        name: "FK_lesson_task_progress_lessons_LessonId",
                        column: x => x.LessonId,
                        principalTable: "lessons",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_lesson_task_progress_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_simulation_sessions_UserId_ActiveMachineId",
                table: "simulation_sessions",
                columns: new[] { "UserId", "ActiveMachineId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_lesson_task_progress_LessonId",
                table: "lesson_task_progress",
                column: "LessonId");

            migrationBuilder.CreateIndex(
                name: "IX_lesson_task_progress_UserId_LessonId_TaskKey",
                table: "lesson_task_progress",
                columns: new[] { "UserId", "LessonId", "TaskKey" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "lesson_task_progress");

            migrationBuilder.DropIndex(
                name: "IX_simulation_sessions_UserId_ActiveMachineId",
                table: "simulation_sessions");

            migrationBuilder.DropColumn(
                name: "MachineState",
                table: "simulation_sessions");

            migrationBuilder.CreateIndex(
                name: "IX_simulation_sessions_ActiveMachineId",
                table: "simulation_sessions",
                column: "ActiveMachineId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_simulation_sessions_UserId",
                table: "simulation_sessions",
                column: "UserId");
        }
    }
}
