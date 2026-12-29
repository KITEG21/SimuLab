namespace CncAcademy.Domain.Common;

/// <summary>
/// Base type for all domain entities. A GUID identity is generated client-side
/// so entities can be created and related before being persisted.
/// </summary>
public abstract class Entity
{
    public Guid Id { get; set; } = Guid.NewGuid();
}
