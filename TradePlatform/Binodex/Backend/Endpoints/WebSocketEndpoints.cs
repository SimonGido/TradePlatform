using System.Net.WebSockets;
using System.Text.Json;
using TradePlatform.Binodex.Backend.Services;
using TradePlatform.Binodex.Configuration;
using TradePlatform.Binodex.Models;
using TradePlatform.Binodex.Services;

namespace TradePlatform.Binodex.Backend.Endpoints;

public static class WebSocketEndpoints
{
    private const int MaxRequestSize = 64 * 1024;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static IEndpointRouteBuilder MapWebSocketEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.Map("/ws/candles", HandleCandlesSocket);
        return endpoints;
    }

    // Protocol: the client sends one CandleSubscriptionRequest as JSON, then receives
    // GraphicTick messages until either side closes the connection.
    private static async Task HandleCandlesSocket(HttpContext context, CandleWebSocketHub hub, ILoggerFactory loggerFactory)
    {
        if (!context.WebSockets.IsWebSocketRequest)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            return;
        }

        var logger = loggerFactory.CreateLogger(typeof(WebSocketEndpoints));
        var cancellationToken = context.RequestAborted;
        var closeStatus = WebSocketCloseStatus.NormalClosure;

        using var socket = await context.WebSockets.AcceptWebSocketAsync();
        var buffer = new byte[4096];
        Guid? clientId = null;

        try
        {
            var json = await socket.ReceiveTextAsync(buffer, MaxRequestSize, cancellationToken);
            if (json == null)
                return;

            var request = JsonSerializer.Deserialize<CandleSubscriptionRequest>(json, JsonOptions);
            if (request == null ||
                string.IsNullOrWhiteSpace(request.Symbol) ||
                !BinodexIntervals.IsSupported(request.Interval))
            {
                throw new JsonException("Missing symbol or unsupported interval.");
            }

            clientId = hub.AddClient(socket, request);

            // Nothing more is expected from the client; wait until it disconnects.
            while (await socket.ReceiveTextAsync(buffer, MaxRequestSize, cancellationToken) != null)
            {
            }
        }
        catch (JsonException ex)
        {
            logger.LogWarning("Invalid subscription request: {Message}", ex.Message);
            closeStatus = WebSocketCloseStatus.InvalidPayloadData;
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
        }
        catch (WebSocketException ex)
        {
            logger.LogDebug("Client {ClientId} disconnected unexpectedly: {Message}", clientId, ex.Message);
        }
        finally
        {
            if (clientId != null)
                hub.RemoveClient(clientId.Value);

            if (socket.State is WebSocketState.Open or WebSocketState.CloseReceived)
            {
                try
                {
                    await socket.CloseAsync(closeStatus, null, CancellationToken.None);
                }
                catch (Exception ex) when (ex is WebSocketException or InvalidOperationException)
                {
                    // Socket already broken or a send is in progress; nothing more to do.
                }
            }
        }
    }
}
