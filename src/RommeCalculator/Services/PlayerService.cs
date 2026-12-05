using Microsoft.EntityFrameworkCore;
using RommeCalculator.Data;
using RommeCalculator.Models;

namespace RommeCalculator.Services;

public class PlayerService(IDbContextFactory<RommeDbContext> dbFactory)
{
    public async Task<List<Player>> GetActivePlayersAsync()
    {
        using var db = await dbFactory.CreateDbContextAsync();
        return await db.Players
            .Where(p => !p.IsArchived)
            .OrderBy(p => p.Name)
            .ToListAsync();
    }

    public async Task<Player> CreatePlayerAsync(string name)
    {
        name = name.Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("Der Name darf nicht leer sein.", nameof(name));
        }

        using var db = await dbFactory.CreateDbContextAsync();
        var player = new Player { Name = name };
        db.Players.Add(player);
        await db.SaveChangesAsync();
        return player;
    }

    public async Task RenamePlayerAsync(int playerId, string newName)
    {
        newName = newName.Trim();
        if (string.IsNullOrWhiteSpace(newName))
        {
            throw new ArgumentException("Der Name darf nicht leer sein.", nameof(newName));
        }

        using var db = await dbFactory.CreateDbContextAsync();
        var player = await db.Players.FindAsync(playerId);
        if (player is null) return;

        player.Name = newName;
        await db.SaveChangesAsync();
    }

    /// <summary>
    /// Entfernt einen Spieler. Spieler mit vorhandener Spielhistorie werden nur archiviert
    /// (bleiben für Statistiken erhalten), unbenutzte Spieler werden endgültig gelöscht.
    /// </summary>
    public async Task RemovePlayerAsync(int playerId)
    {
        using var db = await dbFactory.CreateDbContextAsync();
        var player = await db.Players.FindAsync(playerId);
        if (player is null) return;

        var hasHistory = await db.GameParticipants.AnyAsync(gp => gp.PlayerId == playerId);
        if (hasHistory)
        {
            player.IsArchived = true;
        }
        else
        {
            db.Players.Remove(player);
        }

        await db.SaveChangesAsync();
    }
}
