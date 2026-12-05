namespace TradePlatform.Binodex.Models;

public sealed class Candle
{
    public long Timestamp { get; init; }

    public DateTime DateTime { get; init; }

    public double Open { get; init; }

    public double High { get; init; }

    public double Low { get; init; }

    public double Close { get; init; }
}

public sealed class Asset
{
    public required string Symbol { get; init; }

    public required string Label { get; init; }

    public bool IsOTC { get; init; }
}

// Live price update received from the BinoDex market socket.
public sealed class GraphicTick
{
    public string Symbol { get; init; } = string.Empty;

    public long Timestamp { get; init; }

    public double Price { get; init; }

    public DateTime DateTime { get; init; }
}
