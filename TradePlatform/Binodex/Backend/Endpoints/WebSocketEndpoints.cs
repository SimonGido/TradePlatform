using System.Net.WebSockets;
using System.Text.Json;
using TradePlatform.Binodex.Backend.Services;
using TradePlatform.Binodex.Configuration;
using TradePlatform.Binodex.Services;

namespace TradePlatform.Binodex.Backend.Endpoints;

public static class WebSocketEndpoints
{
    private static async Task HandleCandlesSocket(
        HttpContext context,
        CandleWebSocketHub hub
    )
    {
        if (!context.WebSockets.IsWebSocketRequest)
        {
            context.Response.StatusCode = 400;
            return;
        }

        using var socket =
            await context.WebSockets.AcceptWebSocketAsync();

        Guid? clientId = null;
        try
        {
            var buffer = new byte[4096];

            // Receive configuration from client
            using var ms = new MemoryStream();

            WebSocketReceiveResult result;

            do
            {
                result = await socket.ReceiveAsync(
                    new ArraySegment<byte>(buffer),
                    context.RequestAborted
                );

                if (result.MessageType == WebSocketMessageType.Close)
                    return;

                if (result.MessageType != WebSocketMessageType.Text)
                    throw new WebSocketException("Expected JSON configuration.");

                ms.Write(buffer, 0, result.Count);

                if (ms.Length > 64 * 1024)
                    throw new WebSocketException("Configuration is too large.");

            } while (!result.EndOfMessage);

            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            };

            var config = JsonSerializer.Deserialize<CandlexWebSocketConfiguration>(
                ms.ToArray(),
                options
            );

            if (config == null ||
                string.IsNullOrWhiteSpace(config.Symbol) ||
                !BinodexHttpClient.Intervals.ContainsKey(config.Interval))
                throw new JsonException("Invalid WebSocket configuration.");

            // Register client with received configuration
            clientId = hub.AddClient(socket, config);

            // Listen for further messages
            while (socket.State == WebSocketState.Open)
            {
                result = await socket.ReceiveAsync(
                    new ArraySegment<byte>(buffer),
                    context.RequestAborted
                );

                if (result.MessageType == WebSocketMessageType.Close)
                    break;
            }
        }
        catch (OperationCanceledException)
        {
            Console.WriteLine($"OperationCanceledException: Client {clientId} disconnected.");
        }
        catch (WebSocketException)
        {
            Console.WriteLine($"WebSocketException: Client {clientId} disconnected unexpectedly.");
        }
        catch (JsonException ex)
        {
            Console.WriteLine($"Invalid WebSocket configuration: {ex.Message}");
        }
        finally
        {
            if (clientId != null)
                hub.RemoveClient(clientId.Value);

            if (socket.State == WebSocketState.Open ||
                socket.State == WebSocketState.CloseReceived)
            {
                try
                {
                    await socket.CloseAsync(
                        WebSocketCloseStatus.NormalClosure,
                        "Connection closed",
                        CancellationToken.None
                    );
                }
                catch (Exception ex) when (ex is WebSocketException or InvalidOperationException)
                {
                    // Socket already broken or a send is in progress; nothing more to do.
                }
            }
        }
    }

    public static IEndpointRouteBuilder MapWebSocketEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.Map("/ws/candles", HandleCandlesSocket);

        return endpoints;
    }
}
