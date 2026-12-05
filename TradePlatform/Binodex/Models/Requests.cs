namespace TradePlatform.Binodex.Models;

// Body of POST /api/candles.
public sealed class CandleRequest
{
    public string Symbol { get; set; } = string.Empty;

    public string Interval { get; set; } = "5s";

    public int Limit { get; set; } = 1000;
}

// First (and only) message a client sends on /ws/candles.
public sealed class CandleSubscriptionRequest
{
    public string Symbol { get; set; } = string.Empty;

    public string Interval { get; set; } = string.Empty;

    public bool OTC { get; set; } = true;
}
