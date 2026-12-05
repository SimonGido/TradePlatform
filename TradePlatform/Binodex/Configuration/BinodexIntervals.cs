namespace TradePlatform.Binodex.Configuration;

// Candle intervals supported by the BinoDex API, in display order.
public static class BinodexIntervals
{
    private static readonly (string Name, TimeSpan Duration)[] _all =
    [
        ("5s", TimeSpan.FromSeconds(5)),
        ("15s", TimeSpan.FromSeconds(15)),
        ("30s", TimeSpan.FromSeconds(30)),
        ("1m", TimeSpan.FromMinutes(1)),
        ("2m", TimeSpan.FromMinutes(2)),
        ("3m", TimeSpan.FromMinutes(3)),
        ("5m", TimeSpan.FromMinutes(5)),
        ("10m", TimeSpan.FromMinutes(10)),
        ("15m", TimeSpan.FromMinutes(15)),
        ("30m", TimeSpan.FromMinutes(30)),
        ("1h", TimeSpan.FromHours(1)),
        ("4h", TimeSpan.FromHours(4)),
        ("1d", TimeSpan.FromDays(1))
    ];

    private static readonly Dictionary<string, TimeSpan> _byName = _all.ToDictionary(i => i.Name, i => i.Duration);

    public static IReadOnlyList<string> Names { get; } = _all.Select(i => i.Name).ToArray();

    public static bool IsSupported(string? interval) => interval != null && _byName.ContainsKey(interval);

    public static bool TryGetDuration(string interval, out TimeSpan duration) => _byName.TryGetValue(interval, out duration);
}
