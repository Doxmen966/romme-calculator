namespace RommeCalculator.Models;

public class GameParticipant
{
    public int Id { get; set; }

    public int GameId { get; set; }
    public Game Game { get; set; } = null!;

    public int PlayerId { get; set; }
    public Player Player { get; set; } = null!;

    public int TurnOrder { get; set; }

    public List<RoundScore> RoundScores { get; set; } = [];
}
