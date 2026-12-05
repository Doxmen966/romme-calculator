namespace RommeCalculator.Models;

public class RoundScore
{
    public int Id { get; set; }

    public int RoundId { get; set; }
    public Round Round { get; set; } = null!;

    public int GameParticipantId { get; set; }
    public GameParticipant GameParticipant { get; set; } = null!;

    public int Points { get; set; }
}
