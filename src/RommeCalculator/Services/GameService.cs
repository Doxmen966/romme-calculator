using Microsoft.EntityFrameworkCore;
using RommeCalculator.Data;
using RommeCalculator.Models;

namespace RommeCalculator.Services;

public record RoundCumulative(int RoundNumber, Dictionary<int, int> CumulativeByParticipant);

public class GameService(IDbContextFactory<RommeDbContext> dbFactory)
{
    public const int MinPlayers = 2;
    public const int MaxPlayers = 6;

    public async Task<List<Game>> GetInProgressGamesAsync()
    {
        using var db = await dbFactory.CreateDbContextAsync();
        return await db.Games
            .Where(g => g.Status == GameStatus.InProgress)
            .Include(g => g.Participants).ThenInclude(p => p.Player)
            .OrderByDescending(g => g.StartedAt)
            .ToListAsync();
    }

    public async Task<List<Game>> GetFinishedGamesAsync()
    {
        using var db = await dbFactory.CreateDbContextAsync();
        return await db.Games
            .Where(g => g.Status == GameStatus.Finished)
            .Include(g => g.Participants).ThenInclude(p => p.Player)
            .Include(g => g.WinnerParticipant).ThenInclude(p => p!.Player)
            .Include(g => g.Rounds)
            .OrderByDescending(g => g.FinishedAt)
            .ToListAsync();
    }

    public async Task<Game?> GetGameAsync(int gameId)
    {
        using var db = await dbFactory.CreateDbContextAsync();
        return await db.Games
            .Include(g => g.Participants).ThenInclude(p => p.Player)
            .Include(g => g.Rounds).ThenInclude(r => r.Scores)
            .Include(g => g.WinnerParticipant).ThenInclude(p => p!.Player)
            .FirstOrDefaultAsync(g => g.Id == gameId);
    }

    public async Task<Game> CreateGameAsync(IReadOnlyList<int> playerIdsInOrder)
    {
        if (playerIdsInOrder.Count < MinPlayers || playerIdsInOrder.Count > MaxPlayers)
        {
            throw new ArgumentException($"Ein Spiel benötigt zwischen {MinPlayers} und {MaxPlayers} Spieler.");
        }

        if (playerIdsInOrder.Distinct().Count() != playerIdsInOrder.Count)
        {
            throw new ArgumentException("Jeder Spieler darf nur einmal ausgewählt werden.");
        }

        using var db = await dbFactory.CreateDbContextAsync();
        var game = new Game { Status = GameStatus.InProgress };

        for (var i = 0; i < playerIdsInOrder.Count; i++)
        {
            game.Participants.Add(new GameParticipant
            {
                PlayerId = playerIdsInOrder[i],
                TurnOrder = i
            });
        }

        db.Games.Add(game);
        await db.SaveChangesAsync();
        return await GetGameAsync(game.Id) ?? game;
    }

    /// <summary>
    /// Ermittelt den Spieler, der in der nächsten (noch nicht eingegebenen) Runde geben muss.
    /// Die Geberrolle rotiert ab dem Startspieler in Auswahlreihenfolge.
    /// </summary>
    public GameParticipant GetCurrentDealer(Game game)
    {
        var ordered = game.Participants.OrderBy(p => p.TurnOrder).ToList();
        var dealerIndex = game.Rounds.Count % ordered.Count;
        return ordered[dealerIndex];
    }

    public Dictionary<int, int> GetTotalScoresByParticipant(Game game)
    {
        var totals = game.Participants.ToDictionary(p => p.Id, _ => 0);
        foreach (var round in game.Rounds)
        {
            foreach (var score in round.Scores)
            {
                totals[score.GameParticipantId] += score.Points;
            }
        }
        return totals;
    }

    /// <summary>Akkumulierte Punktsumme je Spieler nach jeder gespielten Runde (für den Punkteverlauf-Chart).</summary>
    public List<RoundCumulative> GetCumulativeScoresByRound(Game game)
    {
        var running = game.Participants.ToDictionary(p => p.Id, _ => 0);
        var result = new List<RoundCumulative>();

        foreach (var round in game.Rounds.OrderBy(r => r.RoundNumber))
        {
            foreach (var score in round.Scores)
            {
                running[score.GameParticipantId] += score.Points;
            }
            result.Add(new RoundCumulative(round.RoundNumber, new Dictionary<int, int>(running)));
        }

        return result;
    }

    public async Task<Game> AddRoundAsync(int gameId, Dictionary<int, int> pointsByParticipantId)
    {
        using var db = await dbFactory.CreateDbContextAsync();
        var game = await db.Games
            .Include(g => g.Participants)
            .Include(g => g.Rounds).ThenInclude(r => r.Scores)
            .FirstOrDefaultAsync(g => g.Id == gameId)
            ?? throw new InvalidOperationException("Spiel wurde nicht gefunden.");

        if (game.Status != GameStatus.InProgress)
        {
            throw new InvalidOperationException("Das Spiel ist bereits beendet.");
        }

        var participantIds = game.Participants.Select(p => p.Id).ToHashSet();
        if (!participantIds.SetEquals(pointsByParticipantId.Keys))
        {
            throw new ArgumentException("Es müssen für alle Spieler Punkte angegeben werden.");
        }

        var round = new Round
        {
            GameId = gameId,
            RoundNumber = game.Rounds.Count + 1
        };

        foreach (var (participantId, points) in pointsByParticipantId)
        {
            round.Scores.Add(new RoundScore
            {
                GameParticipantId = participantId,
                Points = points
            });
        }

        db.Rounds.Add(round);
        await db.SaveChangesAsync();

        return await GetGameAsync(gameId) ?? game;
    }

    /// <summary>Korrigiert die Punkte einer bereits gespeicherten Runde (z.B. Tippfehler). Funktioniert
    /// auch nach Spielende; in dem Fall wird der Gewinner neu berechnet.</summary>
    public async Task<Game> UpdateRoundAsync(int gameId, int roundId, Dictionary<int, int> pointsByParticipantId)
    {
        using var db = await dbFactory.CreateDbContextAsync();
        var game = await db.Games
            .Include(g => g.Participants)
            .Include(g => g.Rounds).ThenInclude(r => r.Scores)
            .FirstOrDefaultAsync(g => g.Id == gameId)
            ?? throw new InvalidOperationException("Spiel wurde nicht gefunden.");

        var round = game.Rounds.FirstOrDefault(r => r.Id == roundId)
            ?? throw new InvalidOperationException("Runde wurde nicht gefunden.");

        var participantIds = game.Participants.Select(p => p.Id).ToHashSet();
        if (!participantIds.SetEquals(pointsByParticipantId.Keys))
        {
            throw new ArgumentException("Es müssen für alle Spieler Punkte angegeben werden.");
        }

        foreach (var score in round.Scores)
        {
            score.Points = pointsByParticipantId[score.GameParticipantId];
        }

        if (game.Status == GameStatus.Finished)
        {
            var totals = GetTotalScoresByParticipant(game);
            game.WinnerParticipantId = totals.OrderBy(kv => kv.Value).First().Key;
        }

        await db.SaveChangesAsync();
        return await GetGameAsync(gameId) ?? game;
    }

    public async Task<Game> FinishGameAsync(int gameId)
    {
        using var db = await dbFactory.CreateDbContextAsync();
        var game = await db.Games
            .Include(g => g.Participants)
            .Include(g => g.Rounds).ThenInclude(r => r.Scores)
            .FirstOrDefaultAsync(g => g.Id == gameId)
            ?? throw new InvalidOperationException("Spiel wurde nicht gefunden.");

        if (game.Rounds.Count == 0)
        {
            throw new InvalidOperationException("Ein Spiel ohne Runden kann nicht beendet werden.");
        }

        var totals = GetTotalScoresByParticipant(game);
        var winnerParticipantId = totals.OrderBy(kv => kv.Value).First().Key;

        game.Status = GameStatus.Finished;
        game.FinishedAt = DateTime.UtcNow;
        game.WinnerParticipantId = winnerParticipantId;

        await db.SaveChangesAsync();
        return await GetGameAsync(gameId) ?? game;
    }

    public async Task DeleteGameAsync(int gameId)
    {
        using var db = await dbFactory.CreateDbContextAsync();
        var game = await db.Games.FindAsync(gameId);
        if (game is null) return;

        db.Games.Remove(game);
        await db.SaveChangesAsync();
    }
}
