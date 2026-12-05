using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text.Json;
using TradePlatform.Binodex.Models;
using TradePlatform.Binodex.Services;

namespace TradePlatform.Binodex.Backend.Services;

// Fans out upstream ticks to connected frontend clients. One upstream
// subscription is kept per (symbol, otc, interval) while it has at least one client.
public sealed class CandleWebSocketHub
{
    // A client that does not accept a tick within this time is dropped, so it cannot stall the others.
    private static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(5);

    private sealed class Subscription
    {
        public ConcurrentDictionary<Guid, WebSocket> Clients { get; } = new();
    }

    private readonly object _sync = new();

    // client id -> subscription key
    private readonly Dictionary<Guid, string> _clients = new();

    // subscription key -> subscription
    private readonly ConcurrentDictionary<string, Subscription> _subscriptions = new();

    private readonly BinodexWebSocketClient _binodexClient;

    private readonly ILogger<CandleWebSocketHub> _logger;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public CandleWebSocketHub(BinodexWebSocketClient binodexClient, ILogger<CandleWebSocketHub> logger)
    {
        _binodexClient = binodexClient;
        _logger = logger;
        _binodexClient.TickHandler = BroadcastAsync;
    }

    private static string KeyOf(CandleSubscriptionRequest request) =>
        request.Symbol + (request.OTC ? "-OTC" : string.Empty) + "@" + request.Interval;

    public Guid AddClient(WebSocket socket, CandleSubscriptionRequest request)
    {
        var id = Guid.NewGuid();
        var key = KeyOf(request);

        lock (_sync)
        {
            if (!_subscriptions.TryGetValue(key, out var subscription))
            {
                subscription = new Subscription();
                _subscriptions[key] = subscription;
                _binodexClient.Start(key, request.Symbol, request.Interval, request.OTC);
            }

            subscription.Clients[id] = socket;
            _clients[id] = key;
        }

        _logger.LogInformation("Client {ClientId} subscribed to {Key}", id, key);
        return id;
    }

    public void RemoveClient(Guid id)
    {
        lock (_sync)
        {
            if (!_clients.Remove(id, out var key))
                return;

            if (_subscriptions.TryGetValue(key, out var subscription))
            {
                subscription.Clients.TryRemove(id, out _);

                // Last client of this subscription left: stop the upstream feed.
                if (subscription.Clients.IsEmpty)
                {
                    _subscriptions.TryRemove(key, out _);
                    _binodexClient.Stop(key);
                }
            }
        }

        _logger.LogInformation("Client {ClientId} unsubscribed", id);
    }

    private async Task BroadcastAsync(string key, GraphicTick tick)
    {
        if (!_subscriptions.TryGetValue(key, out var subscription))
            return;

        var bytes = JsonSerializer.SerializeToUtf8Bytes(tick, JsonOptions);
        await Task.WhenAll(subscription.Clients.Select(c => SendAsync(c.Key, c.Value, bytes)));
    }

    private async Task SendAsync(Guid id, WebSocket socket, byte[] bytes)
    {
        if (socket.State != WebSocketState.Open)
        {
            RemoveClient(id);
            return;
        }

        using var timeout = new CancellationTokenSource(SendTimeout);
        try
        {
            await socket.SendAsync(bytes, WebSocketMessageType.Text, true, timeout.Token);
        }
        catch (Exception ex) when (ex is WebSocketException or ObjectDisposedException or InvalidOperationException or OperationCanceledException)
        {
            _logger.LogDebug("Dropping client {ClientId}: {Message}", id, ex.Message);
            RemoveClient(id);
        }
    }
}
