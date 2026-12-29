using CncAcademy.Api.Contracts;
using CncAcademy.Api.Extensions;
using CncAcademy.Api.Mapping;
using CncAcademy.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CncAcademy.Api.Controllers;

[ApiController]
[Route("api/learning")]
[Authorize]
public sealed class LearningController : ControllerBase
{
    private readonly IAcademyService _academy;

    public LearningController(IAcademyService academy)
    {
        _academy = academy;
    }

    [HttpGet("paths")]
    public async Task<ActionResult<IReadOnlyList<LearningPathSummaryDto>>> GetPaths(CancellationToken cancellationToken)
    {
        var paths = await _academy.GetLearningPathsAsync(User.GetUserId(), cancellationToken);
        return Ok(paths.Select(p => p.ToDto()).ToList());
    }

    [HttpGet("paths/{slug}")]
    public async Task<ActionResult<LearningPathDetailDto>> GetPath(string slug, CancellationToken cancellationToken)
    {
        var path = await _academy.GetLearningPathAsync(slug, User.GetUserId(), cancellationToken);
        return path is null ? NotFound() : Ok(path.ToDto());
    }

    [HttpGet("courses/{slug}")]
    public async Task<ActionResult<CourseDetailDto>> GetCourse(string slug, CancellationToken cancellationToken)
    {
        var course = await _academy.GetCourseDetailAsync(slug, User.GetUserId(), cancellationToken);
        return course is null ? NotFound() : Ok(course.ToDto());
    }

    [HttpGet("lessons/{lessonId:guid}")]
    public async Task<ActionResult<LessonDto>> GetLesson(Guid lessonId, CancellationToken cancellationToken)
    {
        var lesson = await _academy.GetLessonAsync(lessonId, User.GetUserId(), cancellationToken);
        return lesson is null ? NotFound() : Ok(lesson.ToDto());
    }

    [HttpPost("lessons/{lessonId:guid}/complete")]
    public async Task<ActionResult<LessonProgressDto>> CompleteLesson(
        Guid lessonId,
        [FromBody] CompleteLessonRequest request,
        CancellationToken cancellationToken)
    {
        var progress = await _academy.CompleteLessonAsync(
            User.GetUserId(),
            lessonId,
            request.TimeSpentSeconds,
            cancellationToken);

        return Ok(progress.ToDto());
    }

    [HttpPost("lessons/{lessonId:guid}/tasks/{taskKey}/check")]
    public async Task<ActionResult<LessonTaskCheckDto>> CheckLessonTask(
        Guid lessonId,
        string taskKey,
        [FromBody] CheckLessonTaskRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _academy.CheckLessonTaskAsync(User.GetUserId(), lessonId, taskKey, request.Answer, cancellationToken);
        return Ok(result.ToDto());
    }

    [HttpGet("assessments/{assessmentId:guid}")]
    public async Task<ActionResult<AssessmentDto>> GetAssessment(Guid assessmentId, CancellationToken cancellationToken)
    {
        var assessment = await _academy.GetAssessmentAsync(assessmentId, User.GetUserId(), cancellationToken);
        return assessment is null ? NotFound() : Ok(assessment.ToDto());
    }

    [HttpPost("assessments/{assessmentId:guid}/submit")]
    public async Task<ActionResult<AssessmentResultDto>> SubmitAssessment(
        Guid assessmentId,
        [FromBody] SubmitAssessmentRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _academy.SubmitAssessmentAsync(
            User.GetUserId(),
            assessmentId,
            request.AttemptToken,
            (request.Answers ?? Array.Empty<AssessmentAnswerDto>())
                .Select(a => new AssessmentAnswer(a.QuestionId, a.SelectedIndex))
                .ToList(),
            cancellationToken);

        return Ok(result.ToDto());
    }
}
