using CncAcademy.Domain.Machines;
using CncAcademy.Domain.Oee;
using CncAcademy.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace CncAcademy.Infrastructure.Services;

public interface IOeeService
{
    OeeResult Evaluate(SimulationSession session, double idealCycleTimeSeconds);
    OeeResult Evaluate(SimulationSession session, double idealCycleTimeSeconds, DateTimeOffset now);
    OeeSnapshot CreateSnapshot(SimulationSession session, double idealCycleTimeSeconds, DateTimeOffset now);
    Task<OeeResult?> GetSessionOeeAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<OeeSnapshot>> GetMachineSnapshotsAsync(
        Guid machineId,
        Guid userId,
        DateTimeOffset? from = null,
        CancellationToken cancellationToken = default);
}

public sealed class OeeService : IOeeService
{
    private readonly AppDbContext _db;

    public OeeService(AppDbContext db)
    {
        _db = db;
    }

    public OeeResult Evaluate(SimulationSession session, double idealCycleTimeSeconds)
        => Evaluate(session, idealCycleTimeSeconds, DateTimeOffset.UtcNow);

    public OeeResult Evaluate(SimulationSession session, double idealCycleTimeSeconds, DateTimeOffset now)
        => OeeCalculator.Calculate(OeeInput.FromSession(session, idealCycleTimeSeconds, now));

    public OeeSnapshot CreateSnapshot(SimulationSession session, double idealCycleTimeSeconds, DateTimeOffset now)
    {
        var result = Evaluate(session, idealCycleTimeSeconds, now);
        return new OeeSnapshot
        {
            MachineId = session.MachineId,
            SimulationSessionId = session.Id,
            PeriodStart = session.StartedAt,
            PeriodEnd = session.EndedAt ?? now,
            CreatedAt = now,
            PlannedProductionSeconds = result.PlannedProductionSeconds,
            PlannedDowntimeSeconds = result.PlannedDowntimeSeconds,
            UnplannedDowntimeSeconds = result.UnplannedDowntimeSeconds,
            OperatingSeconds = result.OperatingSeconds,
            TotalCount = result.TotalCount,
            GoodCount = result.GoodCount,
            IdealCycleTimeSeconds = result.IdealCycleTimeSeconds,
            Availability = result.Availability,
            Performance = result.Performance,
            Quality = result.Quality,
            Oee = result.Oee
        };
    }

    public async Task<OeeResult?> GetSessionOeeAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        var session = await _db.SimulationSessions
            .Include(s => s.Machine)
            .FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken);

        return session is null ? null : Evaluate(session, session.Machine.IdealCycleTimeSeconds);
    }

    public async Task<IReadOnlyList<OeeSnapshot>> GetMachineSnapshotsAsync(
        Guid machineId,
        Guid userId,
        DateTimeOffset? from = null,
        CancellationToken cancellationToken = default)
    {
        var query = _db.OeeSnapshots.Where(s =>
            s.MachineId == machineId && s.SimulationSession != null && s.SimulationSession.UserId == userId);
        if (from is not null)
        {
            query = query.Where(s => s.PeriodEnd >= from);
        }

        return await query
            .OrderBy(s => s.PeriodEnd)
            .Take(500)
            .ToListAsync(cancellationToken);
    }
}
