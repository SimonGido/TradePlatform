namespace TradePlatform.Binodex.Configuration;

public sealed class CandleHttpConfiguration
{
    public string Symbol { get; set; } = "EUR/JPY-OTC";

    public string Interval { get; set; } = "5s";

    public int Limit { get; set; } = 1000;

}


public sealed class CandlexWebSocketConfiguration
{
    public string Symbol { get; set; } = string.Empty;
    public string Interval { get; set; } = string.Empty;
    public bool OTC { get; set; } = true;
}