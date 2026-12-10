using System.Text;
using System.Threading.RateLimiting;
using AssetTracker.Api.Data;
using AssetTracker.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

var sqlitePath = Environment.GetEnvironmentVariable("ASSETTRACKER_SQLITE");
var connectionString = builder.Configuration.GetConnectionString("AssetTracker")
    ?? Environment.GetEnvironmentVariable("ASSETTRACKER_SQL");
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? Environment.GetEnvironmentVariable("ASSETTRACKER_JWT_KEY")
    ?? throw new InvalidOperationException("Set Jwt:Key or ASSETTRACKER_JWT_KEY to a secret of at least 32 characters.");
if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
{
    throw new InvalidOperationException("The JWT signing key must be at least 32 bytes.");
}

builder.Services.AddDbContext<AppDbContext>(options =>
{
    if (!string.IsNullOrWhiteSpace(sqlitePath))
        options.UseSqlite($"Data Source={sqlitePath}");
    else if (!string.IsNullOrWhiteSpace(connectionString))
        options.UseSqlServer(connectionString);
    else
        throw new InvalidOperationException("Set ASSETTRACKER_SQLITE, ConnectionStrings:AssetTracker, or ASSETTRACKER_SQL.");
});
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
    policy.WithOrigins(builder.Configuration["Frontend:Origin"] ?? "http://localhost:5173")
        .AllowAnyHeader()
        .AllowAnyMethod()));
builder.Services.AddAuthentication("Bearer")
    .AddJwtBearer("Bearer", options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "AssetTracker",
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "AssetTrackerClient",
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 5,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0,
            AutoReplenishment = true
        }));
});
builder.Services.AddScoped<IPasswordHasher<AppUser>, PasswordHasher<AppUser>>();

var app = builder.Build();
app.UseRouting();
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
app.MapControllers();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.EnsureCreatedAsync();
    var email = builder.Configuration["BootstrapAdmin:Email"] ?? Environment.GetEnvironmentVariable("ASSETTRACKER_ADMIN_EMAIL");
    var password = builder.Configuration["BootstrapAdmin:Password"] ?? Environment.GetEnvironmentVariable("ASSETTRACKER_ADMIN_PASSWORD");
    var normalizedEmail = email?.Trim().ToLowerInvariant();
    if (!string.IsNullOrWhiteSpace(password) && password.Length < 12)
        throw new InvalidOperationException("The bootstrap administrator password must be at least 12 characters.");
    if (!string.IsNullOrWhiteSpace(normalizedEmail) && !string.IsNullOrWhiteSpace(password)
        && !await db.Users.AnyAsync(user => user.Email == normalizedEmail))
    {
        var admin = new AppUser { Email = normalizedEmail, FullName = "System Administrator", Role = Roles.Administrator, PasswordHash = "" };
        admin.PasswordHash = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AppUser>>().HashPassword(admin, password);
        db.Users.Add(admin);
        await db.SaveChangesAsync();
    }
}

app.Run();
