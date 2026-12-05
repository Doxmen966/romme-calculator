namespace RommeCalculator.Models;

public class Round
{
    public int Id { get; set; }

    public int GameId { get; set; }
    public Game Game { get; set; } = null!;

    public int RoundNumber { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<RoundScore> Scores { get; set; } = [];
}
