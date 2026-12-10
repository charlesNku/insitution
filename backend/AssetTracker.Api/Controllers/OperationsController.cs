using System.Security.Claims;
using AssetTracker.Api.Data;
using AssetTracker.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AssetTracker.Api.Controllers;

[ApiController]
[Route("api")]
[Authorize]
public sealed class OperationsController(AppDbContext db) : ControllerBase
{
    public sealed record DepartmentRequest(string Name, string? Code, string? Location);
    public sealed record TransferRequest(int ToDepartmentId, string? Notes);
    public sealed record MaintenanceRequest(string Description, decimal Cost);

    [HttpGet("departments")]
    public async Task<IActionResult> Departments() => Ok(await db.Departments.AsNoTracking().OrderBy(item => item.Name).ToListAsync());

    [HttpPost("departments")]
    [Authorize(Roles = Roles.Administrator)]
    public async Task<IActionResult> CreateDepartment(DepartmentRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return BadRequest(new { message = "Department name is required." });
        if (await db.Departments.AnyAsync(item => item.Name == request.Name.Trim()))
            return Conflict(new { message = "A department with this name already exists." });
        var department = new Department { Name = request.Name.Trim(), Code = request.Code?.Trim(), Location = request.Location?.Trim() };
        db.Departments.Add(department);
        await db.SaveChangesAsync();
        return Ok(department);
    }

    [HttpPost("assets/{assetId:int}/transfers")]
    [Authorize(Roles = Roles.Administrator + "," + Roles.AssetManager)]
    public async Task<IActionResult> Transfer(int assetId, TransferRequest request)
    {
        var asset = await db.Assets.FindAsync(assetId);
        if (asset is null) return NotFound(new { message = "Asset not found." });
        if (!await db.Departments.AnyAsync(item => item.Id == request.ToDepartmentId))
            return BadRequest(new { message = "Destination department was not found." });
        if (asset.DepartmentId == request.ToDepartmentId)
            return BadRequest(new { message = "Asset is already assigned to that department." });
        var fromDepartmentId = asset.DepartmentId;
        asset.DepartmentId = request.ToDepartmentId;
        db.Transfers.Add(new AssetTransfer
        {
            AssetId = asset.Id, FromDepartmentId = fromDepartmentId, ToDepartmentId = request.ToDepartmentId,
            TransferredBy = User.Identity?.Name ?? User.FindFirstValue(ClaimTypes.Email) ?? "Unknown", Notes = request.Notes
        });
        await db.SaveChangesAsync();
        return Ok(new { message = "Asset transferred successfully." });
    }

    [HttpGet("assets/{assetId:int}/transfers")]
    public async Task<IActionResult> Transfers(int assetId)
    {
        var asset = await db.Assets.AsNoTracking().SingleOrDefaultAsync(item => item.Id == assetId);
        if (asset is null || (User.IsInRole(Roles.DepartmentHead)
            && (!int.TryParse(User.FindFirst("departmentId")?.Value, out var departmentId) || asset.DepartmentId != departmentId)))
            return NotFound();
        return Ok(await db.Transfers.Where(item => item.AssetId == assetId).AsNoTracking().OrderByDescending(item => item.TransferredAtUtc).ToListAsync());
    }

    [HttpGet("maintenance")]
    public async Task<IActionResult> Maintenance([FromQuery] string? status)
    {
        IQueryable<MaintenanceRecord> query = db.MaintenanceRecords.Include(item => item.Asset).AsNoTracking();
        if (User.IsInRole(Roles.DepartmentHead))
        {
            var departmentClaim = User.FindFirst("departmentId")?.Value;
            query = int.TryParse(departmentClaim, out var departmentId)
                ? query.Where(record => db.Assets.Any(asset => asset.Id == record.AssetId && asset.DepartmentId == departmentId))
                : query.Where(_ => false);
        }
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(item => item.Status == status);
        return Ok(await query.OrderByDescending(item => item.ReportedAtUtc).ToListAsync());
    }

    [HttpPost("assets/{assetId:int}/maintenance")]
    public async Task<IActionResult> CreateMaintenance(int assetId, MaintenanceRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Description) || request.Cost < 0)
            return BadRequest(new { message = "Description is required and cost cannot be negative." });
        var asset = await db.Assets.AsNoTracking().SingleOrDefaultAsync(item => item.Id == assetId);
        if (asset is null || (User.IsInRole(Roles.DepartmentHead)
            && (!int.TryParse(User.FindFirst("departmentId")?.Value, out var departmentId) || asset.DepartmentId != departmentId)))
            return NotFound(new { message = "Asset not found." });
        var record = new MaintenanceRecord
        {
            AssetId = assetId, Description = request.Description.Trim(), Cost = request.Cost,
            ReportedBy = User.Identity?.Name ?? User.FindFirstValue(ClaimTypes.Email) ?? "Unknown"
        };
        db.MaintenanceRecords.Add(record);
        await db.SaveChangesAsync();
        return Ok(record);
    }

    [HttpPatch("maintenance/{id:int}/complete")]
    [Authorize(Roles = Roles.Administrator + "," + Roles.AssetManager)]
    public async Task<IActionResult> CompleteMaintenance(int id)
    {
        var record = await db.MaintenanceRecords.FindAsync(id);
        if (record is null) return NotFound();
        record.Status = "Completed";
        record.CompletedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("reports/summary")]
    public async Task<IActionResult> Summary()
    {
        var assets = db.Assets.AsNoTracking();
        IQueryable<MaintenanceRecord> openMaintenance = db.MaintenanceRecords.AsNoTracking()
            .Where(item => item.Status == "Open");
        if (User.IsInRole(Roles.DepartmentHead))
        {
            var departmentClaim = User.FindFirst("departmentId")?.Value;
            assets = int.TryParse(departmentClaim, out var departmentId)
                ? assets.Where(asset => asset.DepartmentId == departmentId)
                : assets.Where(_ => false);
            openMaintenance = int.TryParse(departmentClaim, out var maintenanceDepartmentId)
                ? openMaintenance.Where(record => db.Assets.Any(asset => asset.Id == record.AssetId && asset.DepartmentId == maintenanceDepartmentId))
                : openMaintenance.Where(_ => false);
        }
        return Ok(new
        {
            totalAssets = await assets.CountAsync(),
            availableAssets = await assets.CountAsync(item => item.Status == "Available"),
            assignedAssets = await assets.CountAsync(item => item.Status == "Assigned"),
            maintenanceAssets = await assets.CountAsync(item => item.Status == "Maintenance"),
            totalValue = await assets.SumAsync(item => (decimal?)item.PurchasePrice) ?? 0,
            openMaintenance = await openMaintenance.CountAsync(),
            assetsByCategory = await assets.GroupBy(item => item.Category).Select(group => new { category = group.Key, count = group.Count() }).ToListAsync(),
            assetsByCondition = await assets.GroupBy(item => item.Condition).Select(group => new { condition = group.Key, count = group.Count() }).ToListAsync()
        });
    }

    [HttpGet("notifications")]
    public async Task<IActionResult> Notifications()
    {
        var today = DateTime.UtcNow.Date;
        var warrantyLimit = today.AddDays(30);
        var assets = db.Assets.AsNoTracking();
        var departmentClaim = User.FindFirst("departmentId")?.Value;
        if (User.IsInRole(Roles.DepartmentHead))
            assets = int.TryParse(departmentClaim, out var departmentId)
                ? assets.Where(item => item.DepartmentId == departmentId)
                : assets.Where(_ => false);
        var expiringWarranties = await assets
            .Where(item => item.WarrantyExpiry != null && item.WarrantyExpiry >= today && item.WarrantyExpiry <= warrantyLimit)
            .OrderBy(item => item.WarrantyExpiry)
            .Select(item => new
            {
                type = "Warranty",
                title = "Warranty expiring soon",
                detail = item.Name + " (" + item.AssetTag + ")",
                date = item.WarrantyExpiry
            }).ToListAsync();
        var openRecords = db.MaintenanceRecords.AsNoTracking().Where(item => item.Status == "Open");
        if (User.IsInRole(Roles.DepartmentHead))
            openRecords = int.TryParse(departmentClaim, out var assignedDepartmentId)
                ? openRecords.Where(record => db.Assets.Any(asset => asset.Id == record.AssetId && asset.DepartmentId == assignedDepartmentId))
                : openRecords.Where(_ => false);
        var openMaintenance = await openRecords
            .OrderBy(item => item.ReportedAtUtc)
            .Select(item => new
            {
                type = "Maintenance",
                title = "Service request needs follow-up",
                detail = item.Description,
                date = (DateTime?)item.ReportedAtUtc
            }).ToListAsync();
        return Ok(expiringWarranties.Concat(openMaintenance).OrderBy(item => item.date).Take(8));
    }
}
