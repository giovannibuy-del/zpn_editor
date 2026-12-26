using System.Net.Sockets;
using System.Text;

namespace CutterSteuerung;

/// <summary>ESP32-Bridge im Netzwerk. Wartet die Maschine (CTS), staut sich der Sendevorgang und lässt sich jederzeit abbrechen.</summary>
public sealed class Netz : ILeitung
{
    readonly Socket socket;
    readonly CancellationTokenSource ende = new();
    readonly SemaphoreSlim schreibsperre = new(1, 1);
    int zu;

    public event Action<byte[]>? Empfangen;
    public event Action? Verloren;

    Netz(Socket s) => socket = s;

    public static async Task<Netz> Verbinden(string host, int tcp, int baud, string format, string handshake)
    {
        var s = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            s.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.KeepAlive, true);
            s.SetSocketOption(SocketOptionLevel.Tcp, SocketOptionName.TcpKeepAliveTime, 4);
            s.SetSocketOption(SocketOptionLevel.Tcp, SocketOptionName.TcpKeepAliveInterval, 2);
            s.SetSocketOption(SocketOptionLevel.Tcp, SocketOptionName.TcpKeepAliveRetryCount, 3);
            if (OperatingSystem.IsWindows()) s.SetSocketOption(SocketOptionLevel.Tcp, (SocketOptionName)5, 10); // TCP_MAXRT: Funkabbruch nach 10 s melden
            using (var frist = new CancellationTokenSource(5000))
            {
                try { await s.ConnectAsync(host, tcp, frist.Token); }
                catch (SocketException e) when (e.SocketErrorCode == SocketError.ConnectionRefused) { throw new IOException($"Unter {host} läuft keine ESP32-Bridge. IP-Adresse prüfen."); }
                catch (SocketException e) when (e.SocketErrorCode is SocketError.HostNotFound or SocketError.NoData) { throw new IOException($"Die Adresse {host} wurde nicht gefunden."); }
                catch (Exception e) when (e is SocketException or OperationCanceledException) { throw new IOException($"Die ESP32-Bridge unter {host} ist nicht erreichbar. Strom, WLAN und IP-Adresse prüfen."); }
            }
            var zeile = new StringBuilder();
            using (var frist = new CancellationTokenSource(5000))
            {
                try
                {
                    await Alles(s, Encoding.ASCII.GetBytes($"ZPN1 {baud} {format} {handshake}\n"), frist.Token);
                    var b = new byte[1];
                    while (zeile.Length < 80 && await s.ReceiveAsync(b.AsMemory(), frist.Token) == 1 && b[0] != '\n') zeile.Append((char)b[0]);
                }
                catch (Exception e) when (e is SocketException or OperationCanceledException) { }
            }
            var antwort = zeile.ToString();
            if (antwort.StartsWith("ZPN1 BELEGT")) throw new IOException("Die ESP32-Bridge wird gerade von einem anderen Computer benutzt. Nach einem Verbindungsabbruch wird sie nach rund 10 Sekunden wieder frei.");
            if (!antwort.StartsWith("ZPN1 OK")) throw new IOException($"Unter {host} antwortet keine passende ESP32-Bridge. IP-Adresse prüfen oder die Software neu aufspielen.");
            return new Netz(s);
        }
        catch { s.Dispose(); throw; }
    }

    static async Task Alles(Socket s, ReadOnlyMemory<byte> d, CancellationToken t)
    {
        while (d.Length > 0) d = d[await s.SendAsync(d, t)..];
    }

    public void Starten() => _ = Task.Run(async () =>
    {
        var puffer = new byte[4096];
        try
        {
            while (true)
            {
                int n = await socket.ReceiveAsync(puffer.AsMemory(), ende.Token);
                if (n == 0) break;
                Empfangen?.Invoke(puffer[..n]);
            }
        }
        catch (Exception) { }
        Verlust();
    });

    void Verlust() { if (Schliessen()) Verloren?.Invoke(); }

    public async Task Schreiben(byte[] daten)
    {
        try
        {
            await schreibsperre.WaitAsync(ende.Token);
            try { await Alles(socket, daten, ende.Token); }
            finally { schreibsperre.Release(); }
        }
        catch (OperationCanceledException) { throw new IOException("Verbindung unterbrochen"); }
        catch (Exception e) when (e is SocketException or ObjectDisposedException) { Verlust(); throw new IOException("Verbindung unterbrochen"); }
    }

    bool Schliessen()
    {
        if (Interlocked.Exchange(ref zu, 1) != 0) return false;
        try { socket.Shutdown(SocketShutdown.Send); } catch { }
        ende.Cancel();
        socket.Dispose();
        return true;
    }

    public void Dispose() => Schliessen();
}
