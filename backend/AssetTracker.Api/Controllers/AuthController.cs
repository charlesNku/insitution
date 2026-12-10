using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using AssetTracker.Api.Data;
using AssetTracker.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace AssetTracker.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AuthController(
    AppDbContext db,
    IPasswordHasher<AppUser> passwordHasher,
    IConfiguration configuration) : ControllerBase
{
    public sealed record LoginRequest(string Email, string Password);

    [HttpPost("login")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var user = await db.Users.Include(user => user.Department)
            .SingleOrDefaultAsync(user => user.Email == request.Email.Trim().ToLowerInvariant() && user.IsActive);
        if (user is null || passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password) == PasswordVerificationResult.Failed)
            return Unauthorized(new { message = "Invalid email or password." });

        var issuer = configuration["Jwt:Issuer"] ?? "AssetTracker";
        var audience = configuration["Jwt:Audience"] ?? "AssetTrackerClient";
        var key = configuration["Jwt:Key"] ?? Environment.GetEnvironmentVariable("ASSETTRACKER_JWT_KEY")!;
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.FullName),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role)
        };
        if (user.DepartmentId is not null)
            claims.Add(new Claim("departmentId", user.DepartmentId.Value.ToString()));
        var token = new JwtSecurityToken(issuer, audience, claims, expires: DateTime.UtcNow.AddHours(8),
            signingCredentials: new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)), SecurityAlgorithms.HmacSha256));

        return Ok(new
        {
            token = new JwtSecurityTokenHandler().WriteToken(token),
            user = new { user.Id, user.FullName, user.Email, user.Role, user.DepartmentId, departmentName = user.Department?.Name }
        });
    }
}
