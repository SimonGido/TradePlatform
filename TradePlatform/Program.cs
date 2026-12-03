using System.Net.Http;
using System.Net.WebSockets;
using TradePlatform.Binodex.Backend.Endpoints;
using TradePlatform.Binodex.Backend.Services;
using TradePlatform.Binodex.Configuration;
using TradePlatform.Binodex.Services;

public static class EntryPoint
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        // Port API
        builder.WebHost.UseUrls("http://localhost:5000");

        // CORS pre frontend
        builder.Services.AddCors(options =>
        {
            options.AddPolicy("Frontend", policy =>
            {
                policy
                    .WithOrigins("http://localhost:3000")
                    .AllowAnyHeader()
                    .AllowAnyMethod();
            });
        });

        var httpClient = new HttpClient();
        httpClient.Timeout = TimeSpan.FromSeconds(15);

        var binodexHttpClient = new BinodexHttpClient(httpClient);
        var binodexWebSocketClient = new BinodexWebSocketClient();
        var candleHub = new CandleWebSocketHub(binodexWebSocketClient);
       
        binodexWebSocketClient.OnTick += (key, tick) =>
        {
            candleHub.BroadcastAsync(key, tick).Wait();
        };

        builder.Services.AddSingleton(binodexWebSocketClient);
        builder.Services.AddSingleton(binodexHttpClient);

        // Backend API
        builder.Services.AddControllers();
        builder.Services.AddSingleton(candleHub);


        var app = builder.Build();

        app.UseCors("Frontend");


        HttpEndpoints.MapHttpEndpoints(app);

        app.UseWebSockets();
        WebSocketEndpoints.MapWebSocketEndpoints(app);
        await app.RunAsync();
    }
}