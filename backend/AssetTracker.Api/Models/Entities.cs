namespace AssetTracker.Api.Models;

public static class Roles
{
    public const string Administrator = "Administrator";
    public const string AssetManager = "AssetManager";
    public const string DepartmentHead = "DepartmentHead";
    public const string Auditor = "Auditor";
    public static readonly string[] All = [Administrator, AssetManager, DepartmentHead, Auditor];
}

public sealed class AppUser
{
    public int Id { get; set; }
    public required string Email { get; set; }
    public required string FullName { get; set; }
    public required string PasswordHash { get; set; }
    public required string Role { get; set; }
    public int? DepartmentId { get; set; }
    public Department? Department { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class Department
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public string? Code { get; set; }
    public string? Location { get; set; }
}

public sealed class Asset
{
    public int Id { get; set; }
    public required string AssetTag { get; set; }
    public required string Name { get; set; }
    public required string Category { get; set; }
    public string? Manufacturer { get; set; }
    public string? Model { get; set; }
    public string? SerialNumber { get; set; }
    public string Condition { get; set; } = "Good";
    public string Status { get; set; } = "Available";
    public decimal PurchasePrice { get; set; }
    public DateTime? PurchaseDate { get; set; }
    public DateTime? WarrantyExpiry { get; set; }
    public int? DepartmentId { get; set; }
    public Department? Department { get; set; }
    public string? AssignedTo { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class AssetTransfer
{
    public int Id { get; set; }
    public int AssetId { get; set; }
    public int? FromDepartmentId { get; set; }
    public int ToDepartmentId { get; set; }
    public required string TransferredBy { get; set; }
    public string? Notes { get; set; }
    public DateTime TransferredAtUtc { get; set; } = DateTime.UtcNow;
}

public sealed class MaintenanceRecord
{
    public int Id { get; set; }
    public int AssetId { get; set; }
    public Asset? Asset { get; set; }
    public required string Description { get; set; }
    public string Status { get; set; } = "Open";
    public decimal Cost { get; set; }
    public DateTime ReportedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAtUtc { get; set; }
    public required string ReportedBy { get; set; }
}
