using TradePlatform.Binodex.Backend.Endpoints;
using TradePlatform.Binodex.Backend.Services;
using TradePlatform.Binodex.Services;

// Listens on http://localhost:5000 (Kestrel default / launchSettings.json).
// The Vite dev server proxies /api and /ws here, so no CORS is needed.
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHttpClient<BinodexHttpClient>(client =>
{
    client.BaseAddress = BinodexHttpClient.BaseAddress;
    client.Timeout = TimeSpan.FromSeconds(15);
});
builder.Services.AddSingleton<BinodexWebSocketClient>();
builder.Services.AddSingleton<CandleWebSocketHub>();

var app = builder.Build();

app.UseWebSockets();
app.MapHttpEndpoints();
app.MapWebSocketEndpoints();

app.Run();
