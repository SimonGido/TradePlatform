using System.Globalization;
using System.Text.Json;
using TradePlatform.Binodex.Configuration;
using TradePlatform.Binodex.Models;

namespace TradePlatform.Binodex.Services;

// The BinoDex REST API failed or returned something unexpected.
public sealed class BinodexApiException(string message, Exception? inner = null) : Exception(message, inner);

// Typed HttpClient for the BinoDex REST API (registered with AddHttpClient).
public sealed class BinodexHttpClient
{
    public const int MaxCandleLimit = 10_000;

    public static readonly Uri BaseAddress = new("https://api.binodex.app/v1/");

    private readonly HttpClient _httpClient;

    public BinodexHttpClient(HttpClient httpClient)
    {
        _httpClient = httpClient;
    }

    public async Task<List<Asset>> FetchAssetsAsync(CancellationToken cancellationToken)
    {
        using var document = await GetJsonAsync("pairs", cancellationToken);
        var root = document.RootElement;

        if (root.ValueKind != JsonValueKind.Object ||
            !root.TryGetProperty("data", out var data) ||
            data.ValueKind != JsonValueKind.Array)
        {
            throw new BinodexApiException("BinoDex API returned an unexpected JSON format for pairs.");
        }

        var result = new List<Asset>();

        foreach (var element in data.EnumerateArray())
        {
            // NOTE(simon): provider symbols are crypto
            if (element.TryGetProperty("isAvailableBinary", out var availableBinary) &&
                availableBinary.ValueKind == JsonValueKind.False)
            {
                continue;
            }

            var symbol = GetString(element, "symbol");
            var label = GetString(element, "label");
            if (string.IsNullOrEmpty(symbol) || string.IsNullOrEmpty(label))
                continue;

            result.Add(new Asset
            {
                Symbol = symbol,
                Label = label,
                IsOTC = element.TryGetProperty("isOTC", out var isOtc) && isOtc.ValueKind == JsonValueKind.True
            });
        }

        return result;
    }

    public async Task<List<Candle>> FetchCandlesAsync(CandleRequest request, CancellationToken cancellationToken)
    {
        if (!BinodexIntervals.TryGetDuration(request.Interval, out var interval))
            throw new ArgumentException($"Unsupported interval: {request.Interval}", nameof(request));

        long endTime = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        long startTime = endTime - (long)interval.TotalMilliseconds * request.Limit;

        var query = string.Join("&", new Dictionary<string, string>
        {
            ["symbol"] = request.Symbol,
            ["interval"] = request.Interval,
            ["startTime"] = startTime.ToString(CultureInfo.InvariantCulture),
            ["endTime"] = endTime.ToString(CultureInfo.InvariantCulture),
            ["limit"] = request.Limit.ToString(CultureInfo.InvariantCulture),
            ["format"] = "compact"
        }.Select(p => $"{Uri.EscapeDataString(p.Key)}={Uri.EscapeDataString(p.Value)}"));

        using var document = await GetJsonAsync($"klines?{query}", cancellationToken);

        if (document.RootElement.ValueKind != JsonValueKind.Array)
            throw new BinodexApiException("BinoDex API returned an unexpected JSON format for klines.");

        var result = new List<Candle>();

        try
        {
            // Compact format: [timestamp, open, high, low, close, ...]
            foreach (var row in document.RootElement.EnumerateArray())
            {
                if (row.ValueKind != JsonValueKind.Array || row.GetArrayLength() < 5)
                    continue;

                long timestamp = ParseLong(row[0]);

                result.Add(new Candle
                {
                    Timestamp = timestamp,
                    DateTime = DateTimeOffset.FromUnixTimeMilliseconds(timestamp).UtcDateTime,
                    Open = ParseDouble(row[1]),
                    High = ParseDouble(row[2]),
                    Low = ParseDouble(row[3]),
                    Close = ParseDouble(row[4])
                });
            }
        }
        catch (Exception ex) when (ex is FormatException or OverflowException or ArgumentOutOfRangeException)
        {
            throw new BinodexApiException("BinoDex API returned an invalid candle.", ex);
        }

        return result;
    }

    // GETs `path` and parses the response, turning transport and parse failures into BinodexApiException.
    private async Task<JsonDocument> GetJsonAsync(string path, CancellationToken cancellationToken)
    {
        try
        {
            using var response = await _httpClient.GetAsync(path, cancellationToken);
            response.EnsureSuccessStatusCode();

            await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
            return await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            throw new BinodexApiException($"BinoDex API request failed: {ex.Message}", ex);
        }
        catch (JsonException ex)
        {
            throw new BinodexApiException("BinoDex API returned invalid JSON.", ex);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            throw new BinodexApiException("BinoDex API request timed out.", ex);
        }
    }

    private static string? GetString(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    // Values may come as JSON numbers or strings.
    private static long ParseLong(JsonElement element) =>
        long.Parse(element.ToString(), CultureInfo.InvariantCulture);

    private static double ParseDouble(JsonElement element) =>
        double.Parse(element.ToString(), CultureInfo.InvariantCulture);
}
