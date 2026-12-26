using System.IO.Ports;

namespace CutterSteuerung;

public interface ILeitung : IDisposable
{
    event Action<byte[]>? Empfangen;
    event Action? Verloren;
    void Starten();
    Task Schreiben(byte[] daten);
}

/// <summary>Serielle Schnittstelle. Ein von der Maschine angehaltener Sendevorgang (CTS/XOFF) kann jederzeit abgebrochen werden.</summary>
public sealed class Seriell : ILeitung
{
    readonly SerialPort port;
    readonly CancellationTokenSource ende = new();
    readonly SemaphoreSlim schreibsperre = new(1, 1);
    int zu;

    public event Action<byte[]>? Empfangen;
    public event Action? Verloren;

    public static string[] Anschluesse() =>
        SerialPort.GetPortNames().Distinct().OrderBy(n => n.Length).ThenBy(n => n, StringComparer.Ordinal).ToArray();

    public Seriell(string name, int baud, int bits, string paritaet, int stopp, string handshake)
    {
        port = new SerialPort(name, baud, paritaet switch { "E" => Parity.Even, "O" => Parity.Odd, _ => Parity.None }, bits, stopp == 2 ? StopBits.Two : StopBits.One)
        {
            Handshake = handshake switch { "software" => Handshake.XOnXOff, "none" => Handshake.None, _ => Handshake.RequestToSend },
            DtrEnable = handshake != "none",
            WriteTimeout = 200,
            ReadTimeout = 200,
            WriteBufferSize = 4096,
        };
        try { port.Open(); }
        catch (UnauthorizedAccessException) { port.Dispose(); throw new IOException("Der Anschluss wird bereits von einem anderen Programm verwendet."); }
        catch (Exception e) { port.Dispose(); throw new IOException($"Der Anschluss {name} lässt sich nicht öffnen: {e.Message}"); }
        port.DiscardInBuffer();
    }

    /// <summary>Steuerleitungen setzen (ESP32 neu starten, Bootloader). Nur ohne Handshake.</summary>
    public void Leitungen(bool dtr, bool rts) { port.DtrEnable = dtr; port.RtsEnable = rts; }

    public async Task Baudrate(int n)
    {
        for (int i = 0; i < 200 && port.BytesToWrite > 0; i++) await Task.Delay(5);
        await Task.Delay(20);
        port.BaudRate = n;
    }

    public void Starten() => new Thread(Lesen) { IsBackground = true, Name = "Seriell" }.Start();

    void Lesen()
    {
        var puffer = new byte[4096];
        while (!ende.IsCancellationRequested)
        {
            try
            {
                int n = port.Read(puffer, 0, puffer.Length);
                if (n > 0) Empfangen?.Invoke(puffer[..n]);
            }
            catch (TimeoutException) { }
            catch (Exception) { Verlust(); return; }
        }
    }

    void Verlust() { if (Schliessen()) Verloren?.Invoke(); }

    /// <summary>Kehrt zurück, sobald alle Daten an den Treiber übergeben sind.</summary>
    public async Task Schreiben(byte[] daten)
    {
        try
        {
            await schreibsperre.WaitAsync(ende.Token);
            try
            {
                await Task.Run(async () =>
                {
                    // Der Treiber übernimmt nur, was in den Sendepuffer passt. So entsteht nie ein Teilversand mit unbekannter Länge.
                    for (int i = 0; i < daten.Length;)
                    {
                        ende.Token.ThrowIfCancellationRequested();
                        int platz = Math.Min(port.WriteBufferSize - port.BytesToWrite, daten.Length - i);
                        if (platz <= 0 || port.BytesToWrite > 1024) { await Task.Delay(5, ende.Token); continue; }
                        port.Write(daten, i, platz);
                        i += platz;
                    }
                });
            }
            finally { schreibsperre.Release(); }
        }
        catch (OperationCanceledException) { throw new IOException("Verbindung unterbrochen"); }
        catch (Exception e) when (e is IOException or InvalidOperationException or UnauthorizedAccessException or TimeoutException)
        {
            Verlust();
            throw new IOException("Verbindung unterbrochen");
        }
    }

    bool Schliessen()
    {
        if (Interlocked.Exchange(ref zu, 1) != 0) return false;
        ende.Cancel();
        try { port.DiscardOutBuffer(); } catch { }
        // Schliessen kann bei abgezogenem Adapter hängen, deshalb nicht im Fensterthread
        var t = Task.Run(() => { try { port.Dispose(); } catch { } });
        t.Wait(1500);
        return true;
    }

    public void Dispose() => Schliessen();
}
