
using System;
using System.IO;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Concurrent;

using TradePlatform.Binodex.Configuration;

// Prijatá cenová udalosť.
public sealed class GraphicTick
{
    public string Symbol { get; set; } = "";

    public long Timestamp { get; set; }

    public double Price { get; set; }

    public DateTime DateTime { get; set; }
}


public sealed class BinodexWebSocketClient
{
    private class BinodexWebSocketConfiguration
    {
        public string Symbol { get; set; } = "EUR/JPY";
        public string Interval { get; set; } = "5s";
        public bool OTC { get; set; } = true;
    }

    private class BinodexTask
    {
        public Task task = Task.CompletedTask;

        public CancellationTokenSource cancel = new();
    }

    public event Action<string, GraphicTick>? OnTick;

    public event Action<string>? OnLog = (string val) => Console.WriteLine(val);

    private readonly ConcurrentDictionary<string, BinodexTask> _tasks = new();

    private const string WebSocketUrl =
    "wss://api-coins.binodex.app/market/?EIO=4&transport=websocket";


    public void RunConfiguration(
        string key,
        string symbol,
        string interval,
        bool otc
    )
    {
        BinodexWebSocketConfiguration config = new()
        {
            Symbol = symbol,
            Interval = interval,
            OTC = otc
        };
        if (_tasks.TryGetValue(key, out var existingTask))
            return;

        CancellationTokenSource cancellationToken = new();
        var task = Task.Run(async () =>
        {
            try
            {
                await RunAsync(key, config, cancellationToken.Token);
            }
            catch (Exception ex)
            {
                Log($"Error in RunAsync: {ex.Message}");
            }
            finally
            {
                _tasks.TryRemove(key, out _);
            }
        });
        _tasks[key] = new BinodexTask { task = task, cancel = cancellationToken };
    }

    public void StopConfiguration(string key)
    {
        if (_tasks.TryRemove(key, out var task))
        {
            task.cancel.Cancel();
            try
            {
                task.task.Wait();
            }
            catch (AggregateException ex) when (ex.InnerExceptions.All(e => e is TaskCanceledException))
            {
                // Ignore TaskCanceledException
            }
        }
    }

    // Hlavná metóda. Udržiava spojenie a automaticky reconnectuje.
    private async Task RunAsync(
        string key,
        BinodexWebSocketConfiguration config,
        CancellationToken cancellationToken
    )
    {
        int reconnectDelay = 1000;

        while (!cancellationToken.IsCancellationRequested)
        {
            try
            {
                using var ws = new ClientWebSocket();

                ws.Options.KeepAliveInterval =
                    TimeSpan.FromSeconds(20);

                Log("Connecting to BinoDex...");

                await ws.ConnectAsync(
                    new Uri(WebSocketUrl),
                    cancellationToken);

                Log("WebSocket connected.");

                reconnectDelay = 1000;

                await ReceiveLoopAsync(
                    ws,
                    key, config,
                    cancellationToken);
            }
            catch (OperationCanceledException)
                when (cancellationToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                Log($"Connection error: {ex.Message}");
            }

            if (cancellationToken.IsCancellationRequested)
                break;

            Log($"Reconnecting in {reconnectDelay} ms...");

            await Task.Delay(
                reconnectDelay,
                cancellationToken);

            reconnectDelay = Math.Min(
                reconnectDelay * 2,
                30000);
        }

        Log("BinoDex stopped.");
    }

    // Prijímanie WebSocket správ.
    private async Task ReceiveLoopAsync(
        ClientWebSocket ws,
        string key,
        BinodexWebSocketConfiguration config,
        CancellationToken cancellationToken)
    {
        byte[] buffer = new byte[8192];

        bool namespaceConnected = false;

        while (ws.State == WebSocketState.Open &&
               !cancellationToken.IsCancellationRequested)
        {
            using var message = new MemoryStream();

            WebSocketReceiveResult result;

            do
            {
                result = await ws.ReceiveAsync(
                    new ArraySegment<byte>(buffer),
                    cancellationToken);

                if (result.MessageType ==
                    WebSocketMessageType.Close)
                {
                    Log("Server closed connection.");
                    return;
                }

                message.Write(buffer, 0, result.Count);

                if (message.Length > 1_000_000)
                    throw new Exception("Message too large.");

            } while (!result.EndOfMessage);

            if (result.MessageType !=
                WebSocketMessageType.Text)
            {
                continue;
            }

            string packet = Encoding.UTF8.GetString(
                message.ToArray());

            await ProcessPacketAsync(
                ws,
                packet,
                () => namespaceConnected = true,
                key,
                config,
                cancellationToken);

            if (!namespaceConnected &&
                packet.StartsWith("40/graphic,"))
            {
                namespaceConnected = true;
            }
        }
    }

    // Spracovanie Engine.IO a Socket.IO paketov.
    private async Task ProcessPacketAsync(
        ClientWebSocket ws,
        string packet,
        Action connected,
        string key,
        BinodexWebSocketConfiguration config,
        CancellationToken cancellationToken)
    {
        Log($"RECEIVED: {packet}");

        // Engine.IO OPEN handshake.
        if (packet.StartsWith("0"))
        {
            Log("Engine.IO handshake received.");

            // Pripojenie do namespace /graphic.
            await SendAsync(
                ws,
                "40/graphic,",
                cancellationToken);

            Log("Namespace connection requested.");

            return;
        }

        // Engine.IO PING.
        if (packet.StartsWith("2"))
        {
            string pong = "3" + packet.Substring(1);

            await SendAsync(
                ws,
                pong,
                cancellationToken);

            Log($"PONG sent: {pong}");

            return;
        }

        // Engine.IO MESSAGE.
        if (!packet.StartsWith("4"))
            return;

        string socketPacket = packet.Substring(1);

        // Socket.IO namespace CONNECT acknowledgement.
        if (socketPacket.StartsWith("0/graphic,"))
        {
            Log("Connected to /graphic namespace.");

            connected();

            await SubscribeAsync(
                ws,
                key,
                config,
                cancellationToken);

            return;
        }

        // Socket.IO namespace CONNECT error.
        if (socketPacket.StartsWith("4/graphic,"))
        {
            Log($"Namespace error: {socketPacket}");
            return;
        }

        // Socket.IO EVENT.
        if (socketPacket.StartsWith("2/graphic,"))
        {
            string json = socketPacket.Substring(
                "2/graphic,".Length);

            ProcessGraphicEvent(key, json);

            return;
        }

        Log($"Other Socket.IO packet: {socketPacket}");
    }

    // Odber dát.
    private async Task SubscribeAsync(
        ClientWebSocket ws,
        string key,
        BinodexWebSocketConfiguration config,
        CancellationToken cancellationToken)
    {
        var payload = new object[]
        {
            "graphic",
            new
            {
                method = "SUBSCRIBE",
                symbol = config.Symbol,
                interval = config.Interval,
                otc = config.OTC
            }
        };

        string json = JsonSerializer.Serialize(payload);

        string packet = "42/graphic," + json;

        await SendAsync(
            ws,
            packet,
            cancellationToken);

        Log($"SUBSCRIBE sent: {config.Symbol} {config.Interval}");
    }

    // Spracovanie prijatých cien.
    private void ProcessGraphicEvent(string key, string json)
    {
        try
        {
            using var document =
                JsonDocument.Parse(json);

            var root = document.RootElement;

            if (root.ValueKind != JsonValueKind.Array ||
                root.GetArrayLength() < 2)
            {
                return;
            }

            string eventName = root[0].GetString() ?? "";

            if (eventName != "graphic")
                return;

            var data = root[1];

            var tick = new GraphicTick
            {
                Symbol = data.GetProperty("symbol").GetString() ?? "",
                Timestamp = data.GetProperty("timestamp").GetInt64(),
                Price = data.GetProperty("price").GetDouble()
            };

            tick.DateTime = DateTimeOffset
                .FromUnixTimeMilliseconds(tick.Timestamp)
                .UtcDateTime;

            OnTick?.Invoke(key, tick);
        }
        catch (Exception ex)
        {
            Log($"JSON parsing error: {ex.Message}");
            Log($"Raw JSON: {json}");
        }
    }

    // Odoslanie textového paketu.
    private static async Task SendAsync(
        ClientWebSocket ws,
        string message,
        CancellationToken cancellationToken)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(message);

        await ws.SendAsync(
            new ArraySegment<byte>(bytes),
            WebSocketMessageType.Text,
            true,
            cancellationToken);
    }

    private void Log(string message)
    {
        OnLog?.Invoke(
            $"[{DateTime.UtcNow:HH:mm:ss.fff} UTC] {message}");
    }
}


