using Microsoft.EntityFrameworkCore;
using RommeCalculator.Models;

namespace RommeCalculator.Data;

public class RommeDbContext(DbContextOptions<RommeDbContext> options) : DbContext(options)
{
    public DbSet<Player> Players => Set<Player>();
    public DbSet<Game> Games => Set<Game>();
    public DbSet<GameParticipant> GameParticipants => Set<GameParticipant>();
    public DbSet<Round> Rounds => Set<Round>();
    public DbSet<RoundScore> RoundScores => Set<RoundScore>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Player>(e =>
        {
            e.HasIndex(p => p.Name);
        });

        modelBuilder.Entity<Game>(e =>
        {
            e.HasOne(g => g.WinnerParticipant)
                .WithMany()
                .HasForeignKey(g => g.WinnerParticipantId)
                .OnDelete(DeleteBehavior.Restrict);

            e.HasMany(g => g.Participants)
                .WithOne(p => p.Game)
                .HasForeignKey(p => p.GameId)
                .OnDelete(DeleteBehavior.Cascade);

            e.HasMany(g => g.Rounds)
                .WithOne(r => r.Game)
                .HasForeignKey(r => r.GameId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<GameParticipant>(e =>
        {
            e.HasIndex(p => new { p.GameId, p.TurnOrder }).IsUnique();

            e.HasOne(p => p.Player)
                .WithMany(pl => pl.Participations)
                .HasForeignKey(p => p.PlayerId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Round>(e =>
        {
            e.HasIndex(r => new { r.GameId, r.RoundNumber }).IsUnique();

            e.HasMany(r => r.Scores)
                .WithOne(s => s.Round)
                .HasForeignKey(s => s.RoundId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<RoundScore>(e =>
        {
            e.HasIndex(s => new { s.RoundId, s.GameParticipantId }).IsUnique();

            e.HasOne(s => s.GameParticipant)
                .WithMany(p => p.RoundScores)
                .HasForeignKey(s => s.GameParticipantId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
