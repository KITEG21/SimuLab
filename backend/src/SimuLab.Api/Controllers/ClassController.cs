using SimuLab.Api.Contracts;
using SimuLab.Api.Mapping;
using SimuLab.Domain.Users;
using SimuLab.Infrastructure.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace SimuLab.Api.Controllers;

/// <summary>Instructor view of the class: every learner's progress, read-only.</summary>
[ApiController]
[Route("api/class")]
[Authorize(Roles = UserRoles.Instructor + "," + UserRoles.Admin)]
public sealed class ClassController : ControllerBase
{
    private readonly IClassService _class;
    private readonly IProgressService _progress;

    public ClassController(IClassService classService, IProgressService progress)
    {
        _class = classService;
        _progress = progress;
    }

    [HttpGet("students")]
    public async Task<ActionResult<IReadOnlyList<ClassStudentDto>>> GetStudents(CancellationToken cancellationToken)
    {
        var students = await _class.GetStudentsAsync(cancellationToken);
        return Ok(students.Select(s => s.ToDto()).ToList());
    }

    [HttpGet("students/{studentId:guid}/progress")]
    public async Task<ActionResult<ProgressDto>> GetStudentProgress(Guid studentId, CancellationToken cancellationToken)
    {
        if (!await _class.IsStudentAsync(studentId, cancellationToken))
        {
            return NotFound();
        }

        var progress = await _progress.GetProgressAsync(studentId, cancellationToken);
        return Ok(progress.ToDto());
    }
}
