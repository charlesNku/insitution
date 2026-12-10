using AssetTracker.Api.Data;
using AssetTracker.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AssetTracker.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public sealed class AssetsController(AppDbContext db) : ControllerBase
{
    private static readonly string[] Conditions = ["New", "Good", "Fair", "Poor", "Damaged"];
    private static readonly string[] Statuses = ["Available", "Assigned", "Maintenance", "Retired", "Lost"];

    public sealed record AssetRequest(
        string AssetTag, string Name, string Category, string? Manufacturer, string? Model,
        string? SerialNumber, string Condition, string Status, decimal PurchasePrice,
        DateTime? PurchaseDate, DateTime? WarrantyExpiry, int? DepartmentId, string? AssignedTo, string? Notes);

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search, [FromQuery] string? status)
    {
        IQueryable<Asset> query = db.Assets.Include(asset => asset.Department).AsNoTracking();
        if (User.IsInRole(Roles.DepartmentHead))
        {
            var departmentClaim = User.FindFirst("departmentId")?.Value;
            query = int.TryParse(departmentClaim, out var departmentId)
                ? query.Where(asset => asset.DepartmentId == departmentId)
                : query.Where(_ => false);
        }
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(asset => asset.Name.Contains(search) || asset.AssetTag.Contains(search) || asset.Category.Contains(search));
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(asset => asset.Status == status);
        return Ok(await query.OrderBy(asset => asset.AssetTag).ToListAsync());
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var asset = await db.Assets.Include(item => item.Department).AsNoTracking().SingleOrDefaultAsync(item => item.Id == id);
        if (asset is null || (User.IsInRole(Roles.DepartmentHead)
            && (!int.TryParse(User.FindFirst("departmentId")?.Value, out var departmentId) || asset.DepartmentId != departmentId)))
            return NotFound();
        return Ok(asset);
    }

    [HttpPost]
    [Authorize(Roles = Roles.Administrator + "," + Roles.AssetManager)]
    public async Task<IActionResult> Create(AssetRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.AssetTag) || string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Category))
            return BadRequest(new { message = "Asset tag, name, and category are required." });
        if (!IsValid(request) || !await DepartmentExists(request.DepartmentId))
            return BadRequest(new { message = "Check condition, status, purchase price, and selected department." });
        if (await db.Assets.AnyAsync(item => item.AssetTag == request.AssetTag.Trim()))
            return Conflict(new { message = "An asset with this tag already exists." });
        var asset = new Asset
        {
            AssetTag = request.AssetTag.Trim(), Name = request.Name.Trim(), Category = request.Category.Trim(),
            Manufacturer = request.Manufacturer, Model = request.Model, SerialNumber = request.SerialNumber,
            Condition = request.Condition, Status = request.Status, PurchasePrice = request.PurchasePrice,
            PurchaseDate = request.PurchaseDate, WarrantyExpiry = request.WarrantyExpiry, DepartmentId = request.DepartmentId,
            AssignedTo = request.AssignedTo, Notes = request.Notes
        };
        db.Assets.Add(asset);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = asset.Id }, asset);
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = Roles.Administrator + "," + Roles.AssetManager)]
    public async Task<IActionResult> Update(int id, AssetRequest request)
    {
        var asset = await db.Assets.FindAsync(id);
        if (asset is null) return NotFound();
        if (string.IsNullOrWhiteSpace(request.AssetTag) || string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Category)
            || !IsValid(request) || !await DepartmentExists(request.DepartmentId))
            return BadRequest(new { message = "Check required fields, purchase price, and department." });
        if (await db.Assets.AnyAsync(item => item.Id != id && item.AssetTag == request.AssetTag.Trim()))
            return Conflict(new { message = "An asset with this tag already exists." });
        asset.AssetTag = request.AssetTag.Trim(); asset.Name = request.Name.Trim(); asset.Category = request.Category.Trim();
        asset.Manufacturer = request.Manufacturer; asset.Model = request.Model; asset.SerialNumber = request.SerialNumber;
        asset.Condition = request.Condition; asset.Status = request.Status; asset.PurchasePrice = request.PurchasePrice;
        asset.PurchaseDate = request.PurchaseDate; asset.WarrantyExpiry = request.WarrantyExpiry;
        asset.DepartmentId = request.DepartmentId; asset.AssignedTo = request.AssignedTo; asset.Notes = request.Notes;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = Roles.Administrator)]
    public async Task<IActionResult> Delete(int id)
    {
        var asset = await db.Assets.FindAsync(id);
        if (asset is null) return NotFound();
        if (await db.Transfers.AnyAsync(item => item.AssetId == id) || await db.MaintenanceRecords.AnyAsync(item => item.AssetId == id))
            return Conflict(new { message = "This asset has an accountability history. Mark it as Retired instead of deleting it." });
        db.Assets.Remove(asset);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private Task<bool> DepartmentExists(int? id) => id is null ? Task.FromResult(true) : db.Departments.AnyAsync(item => item.Id == id);
    private static bool IsValid(AssetRequest request) =>
        request.PurchasePrice >= 0 && Conditions.Contains(request.Condition) && Statuses.Contains(request.Status);
}
