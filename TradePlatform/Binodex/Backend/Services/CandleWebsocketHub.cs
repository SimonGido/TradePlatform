using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text.Json;
using TradePlatform.Binodex.Configuration;

namespace TradePlatform.Binodex.Backend.Services;

// Fans out upstream ticks to connected frontend clients. One upstream
// subscription is kept per (symbol, otc, interval) while it has at least one client.
public sealed class CandleWebSocketHub
{
    private sealed class Subscription
    {
        public required string Symbol { get; init; }
        public required string Interval { get; init; }
        public required bool OTC { get; init; }

        public string Key => Symbol + (OTC ? "-OTC" : string.Empty) + "@" + Interval;

        public ConcurrentDictionary<Guid, WebSocket> Clients { get; } = new();
    }

    private readonly object _sync = new();

    // client id -> subscription key
    private readonly Dictionary<Guid, string> _clients = new();

    // subscription key -> subscription
    private readonly ConcurrentDictionary<string, Subscription> _subscriptions = new();

    private readonly BinodexWebSocketClient _binodexClient;

    private readonly JsonSerializerOptions _jsonOptions = new(JsonSerializerDefaults.Web);

    public CandleWebSocketHub(BinodexWebSocketClient binodexClient)
    {
        _binodexClient = binodexClient;
    }

    public Guid AddClient(WebSocket socket, CandlexWebSocketConfiguration config)
    {
        var id = Guid.NewGuid();
        var requested = new Subscription
        {
            Symbol = config.Symbol,
            Interval = config.Interval,
            OTC = config.OTC
        };

        lock (_sync)
        {
            if (!_subscriptions.TryGetValue(requested.Key, out var subscription))
            {
                subscription = requested;
                _subscriptions[subscription.Key] = subscription;
                _binodexClient.RunConfiguration(subscription.Key, subscription.Symbol, subscription.Interval, subscription.OTC);
            }

            subscription.Clients[id] = socket;
            _clients[id] = subscription.Key;
        }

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
                    _binodexClient.StopConfiguration(key);
                }
            }
        }
    }

    public async Task BroadcastAsync<T>(
        string key,
        T payload,
        CancellationToken cancellationToken = default
    )
    {
        if (!_subscriptions.TryGetValue(key, out var subscription))
            return;

        var bytes = JsonSerializer.SerializeToUtf8Bytes(payload, _jsonOptions);

        foreach (var (id, socket) in subscription.Clients)
        {
            if (socket.State != WebSocketState.Open)
            {
                RemoveClient(id);
                continue;
            }

            try
            {
                await socket.SendAsync(bytes, WebSocketMessageType.Text, true, cancellationToken);
            }
            catch (Exception ex) when (ex is WebSocketException or ObjectDisposedException or InvalidOperationException)
            {
                RemoveClient(id);
            }
        }
    }
}
