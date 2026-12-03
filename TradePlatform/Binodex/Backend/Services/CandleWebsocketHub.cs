
using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text.Json;
using TradePlatform.Binodex.Configuration;

namespace TradePlatform.Binodex.Backend.Services;

public sealed class CandleWebSocketHub
{
    private class WebsocketConfiguration
    {
        public string Symbol { get; set; } = "EUR/JPY";
        public string Interval { get; set; } = "5s";
        public bool OTC { get; set; } = true;

        public string Key => Symbol + (OTC ? "-OTC" : string.Empty) + "@" + Interval;

        public ConcurrentDictionary<Guid, WebSocket> Clients { get; } = new();
    }


    private readonly ConcurrentDictionary<Guid, string> _clients = new();

    private readonly ConcurrentDictionary<string, WebsocketConfiguration> _clientConfigs = new();

    private readonly BinodexWebSocketClient _binodexClient;


    private readonly JsonSerializerOptions _jsonOptions =
        new(JsonSerializerDefaults.Web);

    public CandleWebSocketHub(BinodexWebSocketClient binodexClient)
    {
        _binodexClient = binodexClient;
    }

    public Guid AddClient(WebSocket socket, CandlexWebSocketConfiguration config)
    {
        var id = Guid.NewGuid();
        WebsocketConfiguration ws_config = new()
        {
            Symbol = config.Symbol,
            Interval = config.Interval,
            OTC = config.OTC
        };

        if (!_clientConfigs.TryGetValue(ws_config.Key, out var updatedConfig))
        {
            _clientConfigs.TryAdd(ws_config.Key, ws_config);
            updatedConfig = ws_config;

            // New configuration added, run it
            _binodexClient.RunConfiguration(
                updatedConfig.Key,
                updatedConfig.Symbol,
                updatedConfig.Interval,
                updatedConfig.OTC
            );
        }

        updatedConfig.Clients.TryAdd(id, socket);
        _clients.TryAdd(id, updatedConfig.Key);

        return id;
    }

    public void RemoveClient(Guid id)
    {
        if (_clients.TryGetValue(id, out var key))
        {
            _clients.TryRemove(id, out _);
            if (_clientConfigs.TryGetValue(key, out var config))
            {
                config.Clients.TryRemove(id, out _);
                if (config.Clients.IsEmpty)
                {
                    _clientConfigs.TryRemove(key, out _);
                    if (_clientConfigs.IsEmpty)
                        _binodexClient.StopConfiguration(key);
                }
            }
        }
    }

    public async Task BroadcastAsync<T>(
        string key,
        T candle,
        CancellationToken cancellationToken = default
    )
    {
        var json = JsonSerializer.Serialize(candle, _jsonOptions);
        var bytes = System.Text.Encoding.UTF8.GetBytes(json);

        if (_clientConfigs.TryGetValue(key, out var config))
        {
            foreach (var client in config.Clients)
            {
                var socket = client.Value;

                if (socket.State != WebSocketState.Open)
                {
                    RemoveClient(client.Key);
                    continue;
                }

                try
                {
                    await socket.SendAsync(
                        bytes,
                        WebSocketMessageType.Text,
                        true,
                        cancellationToken
                    );
                }
                catch
                {
                    RemoveClient(client.Key);
                }
            }
        }
    }
}
