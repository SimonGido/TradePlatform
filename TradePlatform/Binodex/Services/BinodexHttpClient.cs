using System.Globalization;
using System.Text.Json;
using TradePlatform.Binodex.Configuration;

namespace TradePlatform.Binodex.Services;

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
    public string? Symbol { get; init; } = null;
    public string? Label { get; init; } = null;
    public bool IsOTC { get; init; }
}


public sealed class BinodexHttpClient
{
    public static IReadOnlyDictionary<string, long> Intervals => _intervals;

    public const int MaxCandleLimit = 10_000;

    private readonly HttpClient _httpClient;

    private static readonly Dictionary<string, long> _intervals = new()
    {
        ["5s"] = 5 * 1000,
        ["15s"] = 15 * 1000,
        ["30s"] = 30 * 1000,
        ["1m"] = 1 * 60 * 1000,
        ["2m"] = 2 * 60 * 1000,
        ["3m"] = 3 * 60 * 1000,
        ["5m"] = 5 * 60 * 1000,
        ["10m"] = 10 * 60 * 1000,
        ["15m"] = 15 * 60 * 1000,
        ["30m"] = 30 * 60 * 1000,
        ["1h"] = 60 * 60 * 1000,
        ["4h"] = 4 * 60 * 60 * 1000,
        ["1d"] = 1 * 24 * 60 * 60 * 1000
    };


    private const string candlesUrl =
        "https://api.binodex.app/v1/klines";


    private const string assetsUrl =
        "https://api.binodex.app/v1/pairs";

    public BinodexHttpClient(
        HttpClient httpClient
    )
    {
        _httpClient = httpClient;
    }


    public async Task<List<Asset>> FetchAssetsAsync(
    CancellationToken cancellationToken)
    {
        using var response = await _httpClient.GetAsync(
            assetsUrl,
            cancellationToken);

        response.EnsureSuccessStatusCode();

        await using var stream =
            await response.Content.ReadAsStreamAsync(
                cancellationToken);

        using var document =
            await JsonDocument.ParseAsync(
                stream,
                cancellationToken: cancellationToken);

        var root = document.RootElement;

        if (root.ValueKind != JsonValueKind.Object ||
            !root.TryGetProperty("data", out var dataElement) ||
            dataElement.ValueKind != JsonValueKind.Array)
        {
            throw new JsonException(
                "BinoDex API returned an unexpected JSON format.");
        }

        var result = new List<Asset>();

        foreach (var element in dataElement.EnumerateArray())
        {
            string? symbol = null;
            string? label = null;

            // NOTE(simon): provider symbols are crypto
            if (element.TryGetProperty("isAvailableBinary", out var availableBinary) &&
                availableBinary.ValueKind == JsonValueKind.False)
            {
                continue;
            }
            if (element.TryGetProperty("symbol", out var symbolProp) &&
                symbolProp.ValueKind == JsonValueKind.String)
            {
                symbol = symbolProp.GetString();
            }

            if (element.TryGetProperty("label", out var labelProp) &&
                labelProp.ValueKind == JsonValueKind.String)
            {
                label = labelProp.GetString();
            }
          
            bool isOtc = element.TryGetProperty("isOTC", out var isOtcProp) &&
                         isOtcProp.ValueKind == JsonValueKind.True;

            result.Add(new Asset
            {
                Symbol = symbol,
                Label = label,
                IsOTC = isOtc
            });
        }

        return result;
    }

    public async Task<List<Candle>> FetchCandlesAsync(
        CandleHttpConfiguration config,
        CancellationToken cancellationToken)
    {
        if (!_intervals.TryGetValue(
            config.Interval,
            out long intervalMs))
        {
            throw new InvalidOperationException(
                $"Unsupported interval: {config.Interval}");
        }

        long endTime = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        long startTime = endTime - intervalMs * config.Limit;

        var parameters = new Dictionary<string, string>
        {
            ["symbol"] = config.Symbol,
            ["interval"] = config.Interval,
            ["startTime"] = startTime.ToString(
                CultureInfo.InvariantCulture),
            ["endTime"] = endTime.ToString(
                CultureInfo.InvariantCulture),
            ["limit"] = config.Limit.ToString(
                CultureInfo.InvariantCulture),
            ["format"] = "compact"
        };

        string query = string.Join("&",
            parameters.Select(p =>
                $"{Uri.EscapeDataString(p.Key)}=" +
                $"{Uri.EscapeDataString(p.Value)}"));

        try
        {

            string url = $"{candlesUrl}?{query}";
            using var response = await _httpClient.GetAsync(
                url,
                cancellationToken);

            response.EnsureSuccessStatusCode();

            await using var stream =
                await response.Content.ReadAsStreamAsync(
                    cancellationToken);

            using var document =
                await JsonDocument.ParseAsync(
                    stream,
                    cancellationToken: cancellationToken);

            if (document.RootElement.ValueKind != JsonValueKind.Array)
            {
                throw new JsonException(
                    "BinoDex API returned an unexpected JSON format.");
            }

            var result = new List<Candle>();

            foreach (var row in document.RootElement.EnumerateArray())
            {
                if (row.ValueKind != JsonValueKind.Array ||
                    row.GetArrayLength() < 5)
                {
                    continue;
                }

                long timestamp = ParseLong(row[0]);

                result.Add(new Candle
                {
                    Timestamp = timestamp,

                    DateTime = DateTimeOffset
                        .FromUnixTimeMilliseconds(timestamp)
                        .UtcDateTime,

                    Open = ParseDouble(row[1]),
                    High = ParseDouble(row[2]),
                    Low = ParseDouble(row[3]),
                    Close = ParseDouble(row[4])
                });
            }

            return result;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or FormatException or InvalidOperationException
                                   || (ex is TaskCanceledException && !cancellationToken.IsCancellationRequested))
        {
            // Upstream failure: log it and let the client show "WAITING FOR DATA" / retry.
            Console.WriteLine($"Error fetching candles: {ex.Message}");
            return new List<Candle>();
        }
    }

    private static long ParseLong(JsonElement element)
    {
        return long.Parse(
            element.ToString(),
            CultureInfo.InvariantCulture);
    }

    private static double ParseDouble(JsonElement element)
    {
        return double.Parse(
            element.ToString(),
            CultureInfo.InvariantCulture);
    }
}
