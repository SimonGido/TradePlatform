using System.Net.WebSockets;
using TradePlatform.Binodex.Backend.Services;
using TradePlatform.Binodex.Configuration;
using TradePlatform.Binodex.Services;
using Microsoft.AspNetCore.Mvc;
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
            [FromBody] CandleHttpConfiguration config
        ) =>
        {
            var candles = await http.FetchCandlesAsync(config, CancellationToken.None);
            Console.WriteLine("Fetched candles {0}", candles.Count);
            return Results.Ok(candles);
        });

        endpoints.MapGet("/api/assets", async (
            BinodexHttpClient http
        ) =>
        {
            var assets = await http.FetchAssetsAsync(CancellationToken.None);
            return Results.Ok(assets);
        });
        endpoints.MapGet("/api/intervals", () =>
        {
            return Results.Ok(BinodexHttpClient.Intervals.Keys);
        });
        return endpoints;
    }
}