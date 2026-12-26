using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace CutterSteuerung;

static class Program
{
    [STAThread]
    static void Main()
    {
        using var einmal = new Mutex(true, "Local\\Cutter-Steuerung-PN", out bool erste);
        if (!erste) { MessageBox.Show("Cutter-Steuerung PN läuft bereits.", Fenster.Titel); return; }
        ApplicationConfiguration.Initialize();
        Application.Run(new Fenster());
    }
}

sealed class Fenster : Form
{
    public const string Titel = "Cutter-Steuerung PN";
    readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0x0d, 0x2a, 0x33) };
    readonly string ordner = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Titel);
    string Datei => Path.Combine(ordner, "daten.json");
    ILeitung? seriell;
    int anlauf;
    bool auftrag, darfZu;
    string? skript;

    public Fenster()
    {
        Text = Titel;
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1360, 860);
        MinimumSize = new Size(900, 640);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(0x0d, 0x2a, 0x33);
        Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        Controls.Add(web);
        Load += async (_, _) => await Starten();
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        // Windows 11: Titelleiste in der Farbe der Zeichenfläche
        int an = 1, farbe = 0x00332A0D, text = 0x00FFFFFF;
        DwmSetWindowAttribute(Handle, 20, ref an, 4);
        DwmSetWindowAttribute(Handle, 35, ref farbe, 4);
        DwmSetWindowAttribute(Handle, 36, ref text, 4);
    }

    async Task Starten()
    {
        try
        {
            Directory.CreateDirectory(ordner);
            // Ein Auftrag muss auch bei verdecktem oder minimiertem Fenster ungebremst weiterlaufen
            var opt = new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding", "de");
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(ordner, "WebView2"), opt);
            await web.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show("Die Microsoft Edge WebView2 Runtime fehlt. Sie gehört zu Windows 11 und lässt sich über Windows Update oder von microsoft.com nachinstallieren.", Titel, MessageBoxButtons.OK, MessageBoxIcon.Error);
            darfZu = true; Close(); return;
        }
        var c = web.CoreWebView2;
        c.Settings.AreDevToolsEnabled = false;
        c.Settings.AreBrowserAcceleratorKeysEnabled = false; // F5 würde einen laufenden Auftrag abbrechen
        c.Settings.IsStatusBarEnabled = false;
        c.Settings.IsZoomControlEnabled = false;
        c.WebMessageReceived += async (_, e) => await Befehl(e.TryGetWebMessageAsString());
        c.NewWindowRequested += (_, e) => e.Handled = true;
        c.NavigationStarting += (_, e) => { if (!e.Uri.StartsWith("data:") && e.Uri != "about:blank") e.Cancel = true; };
        c.ProcessFailed += (_, e) => { if (e.ProcessFailedKind is CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.RenderProcessUnresponsive or CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke(() => Absturz(e.ProcessFailedKind)); };
        await Laden();
    }

    async Task Laden()
    {
        var c = web.CoreWebView2;
        if (skript != null) { c.RemoveScriptToExecuteOnDocumentCreated(skript); skript = null; }
        if (File.Exists(Datei)) skript = await c.AddScriptToExecuteOnDocumentCreatedAsync($"window.__stored={JsonSerializer.Serialize(await File.ReadAllTextAsync(Datei))};");
        using var r = new StreamReader(typeof(Fenster).Assembly.GetManifestResourceStream("oberflaeche.html")!, Encoding.UTF8);
        c.NavigateToString(await r.ReadToEndAsync());
    }

    async void Absturz(CoreWebView2ProcessFailedKind art)
    {
        bool lief = auftrag;
        seriell?.Dispose(); seriell = null; Beschaeftigt(false);
        MessageBox.Show(this, lief ? "Die Oberfläche wurde unerwartet beendet. Der laufende Auftrag wurde abgebrochen und die Verbindung getrennt. Bitte den Zustand der Maschine prüfen." : "Die Oberfläche wurde unerwartet beendet. Die Verbindung zur Maschine wurde getrennt.", Titel, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        if (art == CoreWebView2ProcessFailedKind.BrowserProcessExited) { darfZu = true; Close(); return; }
        await Laden();
    }

    async Task Befehl(string text)
    {
        int id = 0;
        try
        {
            using var doc = JsonDocument.Parse(text);
            var a = doc.RootElement;
            id = a.GetProperty("id").GetInt32();
            string S(string n) => a.TryGetProperty(n, out var v) ? v.GetString() ?? "" : "";
            int I(string n) => a.GetProperty(n).GetInt32();
            object ergebnis = true;
            switch (S("cmd"))
            {
                case "ports": ergebnis = Seriell.Anschluesse(); break;
                case "open":
                    seriell?.Dispose(); seriell = null; anlauf++;
                    string port = S("port"), par = S("parity"), flow = S("flow"); int baud = I("baud"), bits = I("bits"), stopp = I("stop");
                    var s = await Task.Run(() => new Seriell(port, baud, bits, par, stopp, flow));
                    Uebernehmen(s);
                    break;
                case "opennet":
                    {
                        seriell?.Dispose(); seriell = null;
                        int nr = ++anlauf;
                        var netz = await Netz.Verbinden(S("host"), I("tcp"), I("baud"), $"{I("bits")}{S("parity")}{I("stop")}", S("flow"));
                        if (nr != anlauf) { netz.Dispose(); throw new IOException("Verbindung unterbrochen"); }
                        Uebernehmen(netz);
                        break;
                    }
                case "signal": (seriell as Seriell)?.Leitungen(a.GetProperty("dtr").GetBoolean(), a.GetProperty("rts").GetBoolean()); break;
                case "baud": if (seriell is Seriell b) await b.Baudrate(I("baud")); break;
                case "write":
                    if (seriell is not { } z) throw new IOException("Keine Verbindung");
                    await z.Schreiben(Convert.FromBase64String(S("data")));
                    break;
                case "close": seriell?.Dispose(); seriell = null; anlauf++; break;
                case "store": Sichern(Datei, S("text")); break;
                case "save":
                    using (var d = new SaveFileDialog { FileName = S("name"), Filter = "Projekt (*.json)|*.json|Alle Dateien|*.*" })
                    {
                        if (d.ShowDialog(this) == DialogResult.OK) Sichern(d.FileName, S("text")); else ergebnis = false;
                    }
                    break;
                case "busy": Beschaeftigt(a.GetProperty("on").GetBoolean()); break;
                default: throw new InvalidOperationException("Unbekannter Befehl");
            }
            Antwort(id, true, ergebnis);
        }
        catch (Exception e) { Antwort(id, false, e.Message); }
    }

    void Uebernehmen(ILeitung s)
    {
        s.Empfangen += d => Spaeter(() => { if (seriell == s) Ereignis("data", Convert.ToBase64String(d)); });
        s.Verloren += () => Spaeter(() => { if (seriell == s) { seriell = null; Ereignis("lost", true); } });
        seriell = s; s.Starten();
    }

    static void Sichern(string ziel, string text)
    {
        var tmp = ziel + ".neu";
        File.WriteAllText(tmp, text, new UTF8Encoding(false));
        File.Move(tmp, ziel, true);
    }

    void Spaeter(Action a) { if (IsHandleCreated && !IsDisposed) try { BeginInvoke(a); } catch (InvalidOperationException) { } }
    void Js(string s) { if (!IsDisposed && web.CoreWebView2 is { } c) _ = c.ExecuteScriptAsync(s); }
    void Antwort(int id, bool ok, object v) => Js($"__host.reply({id},{(ok ? "true" : "false")},{JsonSerializer.Serialize(v)})");
    void Ereignis(string t, object v) => Js($"__host.event({JsonSerializer.Serialize(t)},{JsonSerializer.Serialize(v)})");

    void Beschaeftigt(bool an)
    {
        auftrag = an;
        SetThreadExecutionState(an ? 0x80000001 : 0x80000000); // kein Ruhezustand während eines Auftrags
    }

    protected override async void OnFormClosing(FormClosingEventArgs e)
    {
        base.OnFormClosing(e);
        if (darfZu) { seriell?.Dispose(); return; }
        if (auftrag && MessageBox.Show(this, "Es läuft noch ein Schneidauftrag. Beim Beenden wird die Übertragung abgebrochen. Bereits übertragene Blöcke führt die Maschine noch aus, das Werkzeug kann danach unten stehen bleiben. Besser zuerst «Stopp» drücken.\n\nTrotzdem beenden?", Titel, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes) { e.Cancel = true; return; }
        if (web.CoreWebView2 is not { } c || e.CloseReason == CloseReason.WindowsShutDown) { seriell?.Dispose(); return; }
        // letzte Änderungen sichern, dann schliessen
        e.Cancel = true;
        try
        {
            var t = c.ExecuteScriptAsync("JSON.stringify(pack())");
            if (await Task.WhenAny(t, Task.Delay(3000)) == t && JsonSerializer.Deserialize<string?>(await t) is { Length: > 2 } p) Sichern(Datei, p);
        }
        catch { }
        darfZu = true; Close();
    }

    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int g);
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint f);
}
