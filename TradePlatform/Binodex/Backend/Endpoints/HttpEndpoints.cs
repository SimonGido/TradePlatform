using TradePlatform.Binodex.Configuration;
using TradePlatform.Binodex.Models;
using TradePlatform.Binodex.Services;

namespace TradePlatform.Binodex.Backend.Endpoints;

public static class HttpEndpoints
{
    public static IEndpointRouteBuilder MapHttpEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/health", () => Results.Ok(new { status = "running" }));

        endpoints.MapGet("/api/intervals", () => Results.Ok(BinodexIntervals.Names));

        endpoints.MapGet("/api/assets", (BinodexHttpClient http, ILoggerFactory loggerFactory, CancellationToken cancellationToken) =>
            CallBinodexAsync(() => http.FetchAssetsAsync(cancellationToken), loggerFactory));

        endpoints.MapPost("/api/candles", (CandleRequest request, BinodexHttpClient http, ILoggerFactory loggerFactory, CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(request.Symbol))
                return Task.FromResult(Results.BadRequest("Symbol is required."));

            if (!BinodexIntervals.IsSupported(request.Interval))
                return Task.FromResult(Results.BadRequest($"Unsupported interval: {request.Interval}"));

            if (request.Limit is < 1 or > BinodexHttpClient.MaxCandleLimit)
                return Task.FromResult(Results.BadRequest($"Limit must be between 1 and {BinodexHttpClient.MaxCandleLimit}."));

            return CallBinodexAsync(() => http.FetchCandlesAsync(request, cancellationToken), loggerFactory);
        });

        return endpoints;
    }

    // Upstream failures become 502 Bad Gateway, so the client knows to retry.
    private static async Task<IResult> CallBinodexAsync<T>(Func<Task<T>> call, ILoggerFactory loggerFactory)
    {
        try
        {
            return Results.Ok(await call());
        }
        catch (BinodexApiException ex)
        {
            loggerFactory.CreateLogger(typeof(HttpEndpoints)).LogWarning("{Message}", ex.Message);
            return Results.Problem(ex.Message, statusCode: StatusCodes.Status502BadGateway);
        }
    }
}
