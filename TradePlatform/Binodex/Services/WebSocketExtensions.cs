using System.Net.WebSockets;
using System.Text;

namespace TradePlatform.Binodex.Services;

public static class WebSocketExtensions
{
    // Receives one complete message and returns it as text (empty for a binary message),
    // or null when the peer closes the connection.
    public static async Task<string?> ReceiveTextAsync(
        this WebSocket socket,
        byte[] buffer,
        int maxSize,
        CancellationToken cancellationToken)
    {
        using var message = new MemoryStream();

        while (true)
        {
            var result = await socket.ReceiveAsync(buffer.AsMemory(), cancellationToken);

            if (result.MessageType == WebSocketMessageType.Close)
                return null;

            message.Write(buffer, 0, result.Count);

            if (message.Length > maxSize)
                throw new WebSocketException($"Message larger than {maxSize} bytes.");

            if (result.EndOfMessage)
            {
                return result.MessageType == WebSocketMessageType.Text
                    ? Encoding.UTF8.GetString(message.GetBuffer(), 0, (int)message.Length)
                    : string.Empty;
            }
        }
    }
}
