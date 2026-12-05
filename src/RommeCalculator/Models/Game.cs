namespace RommeCalculator.Models;

public enum GameStatus
{
    InProgress,
    Finished
}

public class Game
{
    public int Id { get; set; }
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? FinishedAt { get; set; }
    public GameStatus Status { get; set; } = GameStatus.InProgress;

    public int? WinnerParticipantId { get; set; }
    public GameParticipant? WinnerParticipant { get; set; }

    public List<GameParticipant> Participants { get; set; } = [];
    public List<Round> Rounds { get; set; } = [];
}
