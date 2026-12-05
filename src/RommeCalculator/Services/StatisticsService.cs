using Microsoft.EntityFrameworkCore;
using RommeCalculator.Data;
using RommeCalculator.Models;

namespace RommeCalculator.Services;

public record PlayerStatistics
{
    public int PlayerId { get; init; }
    public string PlayerName { get; init; } = string.Empty;
    public int GamesPlayed { get; init; }
    public int Wins { get; init; }
    public double WinRate { get; init; }
    public int RoundsPlayed { get; init; }
    public double AveragePointsPerRound { get; init; }
    public int HighestSingleRoundScore { get; init; }
    public double AveragePointsPerGame { get; init; }

    /// <summary>Mittlere Platzierung am Spielende (1 = Sieg, höher = schlechter).</summary>
    public double AverageFinishPosition { get; init; }
}

/// <summary>
/// Aggregierte Statistik für ein Achtel (1-8) der Runden eines Spiels, gepoolt über alle
/// beendeten Spiele eines Spielers hinweg.
/// </summary>
public record RoundBucketStat
{
    public int BucketIndex { get; init; }
    public double AveragePoints { get; init; }
    public double? RoundWinProbability { get; init; }
    public int SampleSize { get; init; }
}

public class StatisticsService(IDbContextFactory<RommeDbContext> dbFactory)
{
    private const int BucketCount = 8;

    public async Task<List<PlayerStatistics>> GetPlayerStatisticsAsync()
    {
        using var db = await dbFactory.CreateDbContextAsync();

        var players = await db.Players.ToListAsync();
        var finishedGames = await LoadFinishedGamesAsync(db);

        var result = new List<PlayerStatistics>();

        foreach (var player in players)
        {
            var participantsForPlayer = finishedGames
                .SelectMany(g => g.Participants.Where(p => p.PlayerId == player.Id)
                    .Select(p => (Game: g, Participant: p)))
                .ToList();

            if (participantsForPlayer.Count == 0)
            {
                continue;
            }

            var gamesPlayed = participantsForPlayer.Count;
            var wins = participantsForPlayer.Count(x => x.Game.WinnerParticipantId == x.Participant.Id);

            var allRoundScores = new List<int>();
            var gameTotals = new List<int>();
            var finishPositions = new List<int>();

            foreach (var (game, participant) in participantsForPlayer)
            {
                var totalsByParticipant = GetTotalScores(game);
                var orderedTotals = totalsByParticipant.OrderBy(kv => kv.Value).Select(kv => kv.Key).ToList();
                finishPositions.Add(orderedTotals.IndexOf(participant.Id) + 1);

                var gameTotal = totalsByParticipant.GetValueOrDefault(participant.Id, 0);
                gameTotals.Add(gameTotal);

                foreach (var round in game.Rounds)
                {
                    var score = round.Scores.FirstOrDefault(s => s.GameParticipantId == participant.Id);
                    if (score is not null)
                    {
                        allRoundScores.Add(score.Points);
                    }
                }
            }

            result.Add(new PlayerStatistics
            {
                PlayerId = player.Id,
                PlayerName = player.Name,
                GamesPlayed = gamesPlayed,
                Wins = wins,
                WinRate = gamesPlayed == 0 ? 0 : (double)wins / gamesPlayed,
                RoundsPlayed = allRoundScores.Count,
                AveragePointsPerRound = allRoundScores.Count == 0 ? 0 : allRoundScores.Average(),
                HighestSingleRoundScore = allRoundScores.Count == 0 ? 0 : allRoundScores.Max(),
                AveragePointsPerGame = gameTotals.Count == 0 ? 0 : gameTotals.Average(),
                AverageFinishPosition = finishPositions.Count == 0 ? 0 : finishPositions.Average(),
            });
        }

        return result
            .OrderByDescending(r => r.Wins)
            .ThenBy(r => r.AveragePointsPerRound)
            .ToList();
    }

    /// <summary>
    /// Teilt die Runden jedes beendeten Spiels eines Spielers proportional in 8 Achtel ein und
    /// aggregiert Ø Punkte sowie Rundensieg-Wahrscheinlichkeit je Achtel über alle Spiele hinweg.
    /// </summary>
    public async Task<List<RoundBucketStat>> GetRoundBucketsForPlayerAsync(int playerId)
    {
        using var db = await dbFactory.CreateDbContextAsync();
        var finishedGames = await LoadFinishedGamesAsync(db);

        var pointsByBucket = Enumerable.Range(1, BucketCount).ToDictionary(b => b, _ => new List<int>());
        var winsByBucket = Enumerable.Range(1, BucketCount).ToDictionary(b => b, _ => 0);
        var samplesByBucket = Enumerable.Range(1, BucketCount).ToDictionary(b => b, _ => 0);

        foreach (var game in finishedGames)
        {
            var participant = game.Participants.FirstOrDefault(p => p.PlayerId == playerId);
            if (participant is null) continue;

            var roundCount = game.Rounds.Count;
            if (roundCount == 0) continue;

            foreach (var round in game.Rounds)
            {
                var myScore = round.Scores.FirstOrDefault(s => s.GameParticipantId == participant.Id);
                if (myScore is null) continue;

                var bucket = Math.Clamp((int)Math.Ceiling(round.RoundNumber / (double)roundCount * BucketCount), 1, BucketCount);

                pointsByBucket[bucket].Add(myScore.Points);
                samplesByBucket[bucket]++;

                var minPointsThisRound = round.Scores.Min(s => s.Points);
                if (myScore.Points == minPointsThisRound)
                {
                    winsByBucket[bucket]++;
                }
            }
        }

        return Enumerable.Range(1, BucketCount).Select(b => new RoundBucketStat
        {
            BucketIndex = b,
            AveragePoints = pointsByBucket[b].Count == 0 ? 0 : pointsByBucket[b].Average(),
            RoundWinProbability = samplesByBucket[b] == 0 ? null : (double)winsByBucket[b] / samplesByBucket[b],
            SampleSize = samplesByBucket[b],
        }).ToList();
    }

    private static async Task<List<Game>> LoadFinishedGamesAsync(RommeDbContext db)
    {
        return await db.Games
            .Where(g => g.Status == GameStatus.Finished)
            .Include(g => g.Participants)
            .Include(g => g.Rounds).ThenInclude(r => r.Scores)
            .ToListAsync();
    }

    private static Dictionary<int, int> GetTotalScores(Game game)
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
}
