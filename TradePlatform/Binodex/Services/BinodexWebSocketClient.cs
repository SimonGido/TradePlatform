using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using TradePlatform.Binodex.Models;

namespace TradePlatform.Binodex.Services;

// Keeps one connection to the BinoDex market socket (Socket.IO over Engine.IO v4) per
// subscription and reconnects automatically until the subscription is stopped.
public sealed class BinodexWebSocketClient
{
    private static readonly Uri WebSocketUrl = new("wss://api-coins.binodex.app/market/?EIO=4&transport=websocket");

    private const string Namespace = "/graphic";
    private const int MaxMessageSize = 1_000_000;
    private const int InitialReconnectDelayMs = 1000;
    private const int MaxReconnectDelayMs = 30_000;

    private sealed record Subscription(string Key, string Symbol, string Interval, bool OTC);

    // subscription key -> cancellation of its connection loop
    private readonly ConcurrentDictionary<string, CancellationTokenSource> _running = new();

    private readonly ILogger<BinodexWebSocketClient> _logger;

    public BinodexWebSocketClient(ILogger<BinodexWebSocketClient> logger)
    {
        _logger = logger;
    }

    // Called for every received tick with the subscription key. Awaited, so ticks
    // of one subscription are delivered in order.
    public Func<string, GraphicTick, Task>? TickHandler { get; set; }

    public void Start(string key, string symbol, string interval, bool otc)
    {
        var cancellation = new CancellationTokenSource();
        if (!_running.TryAdd(key, cancellation))
            return;

        var subscription = new Subscription(key, symbol, interval, otc);
        _ = Task.Run(async () =>
        {
            try
            {
                await RunAsync(subscription, cancellation.Token);
            }
            catch (OperationCanceledException) when (cancellation.IsCancellationRequested)
            {
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "BinoDex [{Key}] stopped unexpectedly", key);
            }
            finally
            {
                // Remove only our own entry; a new one may already be registered under the same key.
                _running.TryRemove(new KeyValuePair<string, CancellationTokenSource>(key, cancellation));
            }
        });
    }

    // Signals the subscription to stop. Does not wait for it: this may be called from
    // within TickHandler (i.e. from the subscription's own receive loop).
    public void Stop(string key)
    {
        if (_running.TryRemove(key, out var cancellation))
            cancellation.Cancel();
    }

    private async Task RunAsync(Subscription subscription, CancellationToken cancellationToken)
    {
        int reconnectDelay = InitialReconnectDelayMs;

        while (!cancellationToken.IsCancellationRequested)
        {
            try
            {
                using var ws = new ClientWebSocket();
                ws.Options.KeepAliveInterval = TimeSpan.FromSeconds(20);

                _logger.LogInformation("BinoDex [{Key}] connecting", subscription.Key);
                await ws.ConnectAsync(WebSocketUrl, cancellationToken);
                reconnectDelay = InitialReconnectDelayMs;

                await ReceiveLoopAsync(ws, subscription, cancellationToken);
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning("BinoDex [{Key}] connection error: {Message}", subscription.Key, ex.Message);
            }

            if (cancellationToken.IsCancellationRequested)
                break;

            _logger.LogInformation("BinoDex [{Key}] reconnecting in {Delay} ms", subscription.Key, reconnectDelay);
            await Task.Delay(reconnectDelay, cancellationToken);
            reconnectDelay = Math.Min(reconnectDelay * 2, MaxReconnectDelayMs);
        }

        _logger.LogInformation("BinoDex [{Key}] stopped", subscription.Key);
    }

    private async Task ReceiveLoopAsync(ClientWebSocket ws, Subscription subscription, CancellationToken cancellationToken)
    {
        var buffer = new byte[8192];

        while (ws.State == WebSocketState.Open && !cancellationToken.IsCancellationRequested)
        {
            var packet = await ws.ReceiveTextAsync(buffer, MaxMessageSize, cancellationToken);
            if (packet == null)
            {
                _logger.LogInformation("BinoDex [{Key}] server closed the connection", subscription.Key);
                return;
            }

            await ProcessPacketAsync(ws, packet, subscription, cancellationToken);
        }
    }

    // Engine.IO packet types: 0 = open, 2 = ping, 4 = message (carrying a Socket.IO packet).
    // Socket.IO packet types: 0 = connect, 2 = event, 4 = connect error.
    private async Task ProcessPacketAsync(
        ClientWebSocket ws,
        string packet,
        Subscription subscription,
        CancellationToken cancellationToken)
    {
        if (packet.Length == 0)
            return;

        switch (packet[0])
        {
            case '0':
                // Handshake done: join the namespace.
                await SendAsync(ws, "40" + Namespace + ",", cancellationToken);
                return;

            case '2':
                await SendAsync(ws, "3" + packet[1..], cancellationToken);
                return;

            case '4':
                break;

            default:
                return;
        }

        var socketPacket = packet[1..];

        if (socketPacket.StartsWith("0" + Namespace + ",", StringComparison.Ordinal))
        {
            _logger.LogInformation("BinoDex [{Key}] connected, subscribing", subscription.Key);
            await SubscribeAsync(ws, subscription, cancellationToken);
        }
        else if (socketPacket.StartsWith("2" + Namespace + ",", StringComparison.Ordinal))
        {
            await ProcessGraphicEventAsync(subscription.Key, socketPacket[(Namespace.Length + 2)..]);
        }
        else if (socketPacket.StartsWith("4" + Namespace + ",", StringComparison.Ordinal))
        {
            _logger.LogWarning("BinoDex [{Key}] namespace error: {Packet}", subscription.Key, socketPacket);
        }
        else
        {
            _logger.LogDebug("BinoDex [{Key}] unhandled packet: {Packet}", subscription.Key, packet);
        }
    }

    private static Task SubscribeAsync(ClientWebSocket ws, Subscription subscription, CancellationToken cancellationToken)
    {
        var payload = new object[]
        {
            "graphic",
            new
            {
                method = "SUBSCRIBE",
                symbol = subscription.Symbol,
                interval = subscription.Interval,
                otc = subscription.OTC
            }
        };

        return SendAsync(ws, "42" + Namespace + "," + JsonSerializer.Serialize(payload), cancellationToken);
    }

    // Event payload: ["graphic", { "symbol": ..., "timestamp": <ms>, "price": ... }]
    private async Task ProcessGraphicEventAsync(string key, string json)
    {
        GraphicTick tick;
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;

            if (root.ValueKind != JsonValueKind.Array ||
                root.GetArrayLength() < 2 ||
                root[0].ValueKind != JsonValueKind.String ||
                root[0].GetString() != "graphic")
            {
                return;
            }

            var data = root[1];
            var timestamp = data.GetProperty("timestamp").GetInt64();

            tick = new GraphicTick
            {
                Symbol = data.GetProperty("symbol").GetString() ?? string.Empty,
                Timestamp = timestamp,
                Price = data.GetProperty("price").GetDouble(),
                DateTime = DateTimeOffset.FromUnixTimeMilliseconds(timestamp).UtcDateTime
            };
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException or KeyNotFoundException or FormatException or ArgumentOutOfRangeException)
        {
            _logger.LogWarning("BinoDex [{Key}] invalid event ({Message}): {Json}", key, ex.Message, json);
            return;
        }

        if (TickHandler != null)
            await TickHandler(key, tick);
    }

    private static Task SendAsync(ClientWebSocket ws, string message, CancellationToken cancellationToken) =>
        ws.SendAsync(new ArraySegment<byte>(Encoding.UTF8.GetBytes(message)), WebSocketMessageType.Text, true, cancellationToken);
}
