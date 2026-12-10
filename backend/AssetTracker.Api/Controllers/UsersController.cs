using AssetTracker.Api.Data;
using AssetTracker.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AssetTracker.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = Roles.Administrator)]
public sealed class UsersController(AppDbContext db, IPasswordHasher<AppUser> passwordHasher) : ControllerBase
{
    public sealed record UserRequest(string FullName, string Email, string Password, string Role, int? DepartmentId);

    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await db.Users.Include(user => user.Department).AsNoTracking()
        .Select(user => new { user.Id, user.FullName, user.Email, user.Role, user.IsActive, user.DepartmentId, departmentName = user.Department == null ? null : user.Department.Name })
        .OrderBy(user => user.FullName).ToListAsync());

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var user = await db.Users.AsNoTracking().Where(item => item.Id == id)
            .Select(item => new { item.Id, item.FullName, item.Email, item.Role, item.IsActive, item.DepartmentId })
            .SingleOrDefaultAsync();
        return user is null ? NotFound() : Ok(user);
    }

    [HttpPost]
    public async Task<IActionResult> Create(UserRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(request.FullName) || string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(request.Password) || request.Password.Length < 12)
            return BadRequest(new { message = "Name and email are required; password must be at least 12 characters." });
        if (!Roles.All.Contains(request.Role)) return BadRequest(new { message = "Role is not supported." });
        if (await db.Users.AnyAsync(user => user.Email == email))
            return Conflict(new { message = "An account with this email already exists." });
        if (request.DepartmentId is not null && !await db.Departments.AnyAsync(item => item.Id == request.DepartmentId))
            return BadRequest(new { message = "Department was not found." });
        var user = new AppUser { FullName = request.FullName.Trim(), Email = email, Role = request.Role, DepartmentId = request.DepartmentId, PasswordHash = "" };
        user.PasswordHash = passwordHasher.HashPassword(user, request.Password);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = user.Id }, new { user.Id, user.FullName, user.Email, user.Role, user.DepartmentId });
    }

    [HttpPatch("{id:int}/role")]
    public async Task<IActionResult> SetRole(int id, [FromQuery] string role, [FromQuery] int? departmentId)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();
        if (!Roles.All.Contains(role)) return BadRequest(new { message = "Role is not supported." });
        if (departmentId is not null && !await db.Departments.AnyAsync(item => item.Id == departmentId))
            return BadRequest(new { message = "Department was not found." });
        user.Role = role;
        user.DepartmentId = departmentId;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id:int}/active")]
    public async Task<IActionResult> SetActive(int id, [FromQuery] bool active)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();
        if (int.TryParse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value, out var currentUserId)
            && user.Id == currentUserId && !active)
            return BadRequest(new { message = "You cannot deactivate your own account." });
        user.IsActive = active;
        await db.SaveChangesAsync();
        return NoContent();
    }
}
