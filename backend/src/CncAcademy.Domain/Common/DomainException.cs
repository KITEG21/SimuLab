namespace CncAcademy.Domain.Common;

/// <summary>
/// Raised when a domain/business rule is violated. The API maps it to HTTP 400/409.
/// </summary>
public class DomainException : Exception
{
    public DomainException(string message) : base(message)
    {
    }

    public DomainException(string message, Exception innerException) : base(message, innerException)
    {
    }
}
