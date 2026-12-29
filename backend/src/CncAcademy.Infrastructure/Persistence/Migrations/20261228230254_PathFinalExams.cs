using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CncAcademy.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PathFinalExams : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<Guid>(
                name: "CourseId",
                table: "assessments",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AddColumn<Guid>(
                name: "LearningPathId",
                table: "assessments",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "QuestionsPerAttempt",
                table: "assessments",
                type: "integer",
                nullable: false,
                defaultValue: 5);

            migrationBuilder.CreateIndex(
                name: "IX_assessments_LearningPathId",
                table: "assessments",
                column: "LearningPathId",
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_assessments_owner",
                table: "assessments",
                sql: "(\"CourseId\" IS NULL) <> (\"LearningPathId\" IS NULL)");

            migrationBuilder.AddForeignKey(
                name: "FK_assessments_learning_paths_LearningPathId",
                table: "assessments",
                column: "LearningPathId",
                principalTable: "learning_paths",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_assessments_learning_paths_LearningPathId",
                table: "assessments");

            migrationBuilder.DropIndex(
                name: "IX_assessments_LearningPathId",
                table: "assessments");

            migrationBuilder.DropCheckConstraint(
                name: "ck_assessments_owner",
                table: "assessments");

            migrationBuilder.DropColumn(
                name: "LearningPathId",
                table: "assessments");

            migrationBuilder.DropColumn(
                name: "QuestionsPerAttempt",
                table: "assessments");

            migrationBuilder.AlterColumn<Guid>(
                name: "CourseId",
                table: "assessments",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);
        }
    }
}
