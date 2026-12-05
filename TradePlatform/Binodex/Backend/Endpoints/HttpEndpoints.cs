using Microsoft.AspNetCore.Mvc;
using TradePlatform.Binodex.Configuration;
using TradePlatform.Binodex.Services;

namespace TradePlatform.Binodex.Backend.Endpoints;

public static class HttpEndpoints
{
    public static IEndpointRouteBuilder MapHttpEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/health", () =>
        {
            return Results.Ok(new { status = "running" });
        });

        endpoints.MapPost("/api/candles", async (
            BinodexHttpClient http,
            [FromBody] CandleHttpConfiguration config,
            CancellationToken cancellationToken
        ) =>
        {
            if (!BinodexHttpClient.Intervals.ContainsKey(config.Interval))
                return Results.BadRequest($"Unsupported interval: {config.Interval}");

            if (config.Limit is < 1 or > BinodexHttpClient.MaxCandleLimit)
                return Results.BadRequest($"Limit must be between 1 and {BinodexHttpClient.MaxCandleLimit}.");

            var candles = await http.FetchCandlesAsync(config, cancellationToken);
            return Results.Ok(candles);
        });

        endpoints.MapGet("/api/assets", async (
            BinodexHttpClient http,
            CancellationToken cancellationToken
        ) =>
        {
            var assets = await http.FetchAssetsAsync(cancellationToken);
            return Results.Ok(assets);
        });

        endpoints.MapGet("/api/intervals", () =>
        {
            return Results.Ok(BinodexHttpClient.Intervals.Keys);
        });
        return endpoints;
    }
}