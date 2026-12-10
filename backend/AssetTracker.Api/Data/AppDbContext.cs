using AssetTracker.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AssetTracker.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<Asset> Assets => Set<Asset>();
    public DbSet<AssetTransfer> Transfers => Set<AssetTransfer>();
    public DbSet<MaintenanceRecord> MaintenanceRecords => Set<MaintenanceRecord>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AppUser>().Property(user => user.Email).HasMaxLength(256);
        modelBuilder.Entity<AppUser>().Property(user => user.FullName).HasMaxLength(150);
        modelBuilder.Entity<AppUser>().Property(user => user.PasswordHash).HasMaxLength(512);
        modelBuilder.Entity<AppUser>().Property(user => user.Role).HasMaxLength(40);
        modelBuilder.Entity<AppUser>().HasIndex(user => user.Email).IsUnique();
        modelBuilder.Entity<Department>().Property(department => department.Name).HasMaxLength(150);
        modelBuilder.Entity<Department>().Property(department => department.Code).HasMaxLength(32);
        modelBuilder.Entity<Department>().Property(department => department.Location).HasMaxLength(200);
        modelBuilder.Entity<Department>().HasIndex(department => department.Name).IsUnique();
        modelBuilder.Entity<Asset>().Property(asset => asset.AssetTag).HasMaxLength(64);
        modelBuilder.Entity<Asset>().Property(asset => asset.Name).HasMaxLength(200);
        modelBuilder.Entity<Asset>().Property(asset => asset.Category).HasMaxLength(100);
        modelBuilder.Entity<Asset>().Property(asset => asset.Manufacturer).HasMaxLength(100);
        modelBuilder.Entity<Asset>().Property(asset => asset.Model).HasMaxLength(100);
        modelBuilder.Entity<Asset>().Property(asset => asset.SerialNumber).HasMaxLength(100);
        modelBuilder.Entity<Asset>().Property(asset => asset.Condition).HasMaxLength(32);
        modelBuilder.Entity<Asset>().Property(asset => asset.Status).HasMaxLength(32);
        modelBuilder.Entity<Asset>().Property(asset => asset.AssignedTo).HasMaxLength(150);
        modelBuilder.Entity<Asset>().Property(asset => asset.Notes).HasMaxLength(2000);
        modelBuilder.Entity<Asset>().HasIndex(asset => asset.AssetTag).IsUnique();
        modelBuilder.Entity<Asset>().Property(asset => asset.PurchasePrice).HasPrecision(18, 2);
        modelBuilder.Entity<AssetTransfer>().Property(transfer => transfer.TransferredBy).HasMaxLength(256);
        modelBuilder.Entity<AssetTransfer>().Property(transfer => transfer.Notes).HasMaxLength(2000);
        modelBuilder.Entity<MaintenanceRecord>().Property(record => record.Description).HasMaxLength(2000);
        modelBuilder.Entity<MaintenanceRecord>().Property(record => record.Status).HasMaxLength(32);
        modelBuilder.Entity<MaintenanceRecord>().Property(record => record.ReportedBy).HasMaxLength(256);
        modelBuilder.Entity<MaintenanceRecord>().Property(record => record.Cost).HasPrecision(18, 2);
        modelBuilder.Entity<AppUser>().HasOne(user => user.Department).WithMany().HasForeignKey(user => user.DepartmentId).OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<Asset>().HasOne(asset => asset.Department).WithMany().HasForeignKey(asset => asset.DepartmentId).OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<AssetTransfer>().HasOne<Asset>().WithMany().HasForeignKey(transfer => transfer.AssetId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<AssetTransfer>().HasOne<Department>().WithMany().HasForeignKey(transfer => transfer.FromDepartmentId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<AssetTransfer>().HasOne<Department>().WithMany().HasForeignKey(transfer => transfer.ToDepartmentId).OnDelete(DeleteBehavior.Restrict);
        modelBuilder.Entity<MaintenanceRecord>().HasOne(record => record.Asset).WithMany().HasForeignKey(record => record.AssetId).OnDelete(DeleteBehavior.Restrict);
    }
}
