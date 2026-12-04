using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("拾光画册工坊")]
[assembly: AssemblyProduct("拾光画册工坊 · Lumina Atelier")]
[assembly: AssemblyDescription("离线多风格照片故事创作工坊")]
[assembly: AssemblyCompany("Lumina Atelier")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

internal static class LuminaLauncher
{
    private const string Title = "拾光画册工坊";
    private static readonly string DataDirectory = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LuminaAtelier");
    private static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);

    [STAThread]
    private static int Main(string[] args)
    {
        bool headless = Array.IndexOf(args, "--headless-test") >= 0;
        string statusFile = null;
        try
        {
            string profile = Path.Combine(DataDirectory, "AppProfile");
            string portFile = Path.Combine(DataDirectory, "desktop-port.txt");
            int? port = null;
            for (int i = 0; i < args.Length; i++)
            {
                switch (args[i])
                {
                    case "--headless-test": break;
                    case "--status-file": statusFile = ReadOption(args, ref i); break;
                    case "--profile-dir":
                        profile = ReadOption(args, ref i);
                        portFile = null;
                        break;
                    case "--port":
                        int requested;
                        if (!int.TryParse(ReadOption(args, ref i), NumberStyles.None, CultureInfo.InvariantCulture,
                            out requested) || requested > 65535)
                            throw new ArgumentException("端口必须为 0 至 65535 的整数。");
                        port = requested;
                        break;
                    default: throw new ArgumentException("无法识别启动选项 " + args[i]);
                }
            }

            profile = new DirectoryInfo(profile).FullName;
            if (profile.Length > Path.GetPathRoot(profile).Length)
                profile = profile.TrimEnd(Path.DirectorySeparatorChar);
            string identity;
            using (SHA256 hash = SHA256.Create())
                identity = BitConverter.ToString(hash.ComputeHash(Utf8.GetBytes(profile.ToUpperInvariant()))).Replace("-", "");

            using (var wake = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\LuminaAtelier.Wake." + identity))
            using (var instance = new Mutex(false, @"Local\LuminaAtelier.Instance." + identity))
            {
                if (!TakeMutex(instance))
                {
                    AllowSetForegroundWindow(-1);
                    wake.Set();
                    return 0;
                }

                try
                {
                    if (!headless)
                    {
                        SetProcessDPIAware();
                        Application.EnableVisualStyles();
                    }
                    using (var server = new LoopbackServer(port, portFile ?? Path.Combine(profile, "desktop-port.txt")))
                    {
                        if (statusFile != null) File.WriteAllText(statusFile, server.Status(), Utf8);
                        if (headless) server.StopSignal.WaitOne();
                        else
                        {
                            string browser = FindBrowser();
                            if (browser == null) RunTray(server, wake);
                            else RunBrowser(browser, profile, server, wake);
                        }
                    }
                }
                finally { instance.ReleaseMutex(); }
            }
            return 0;
        }
        catch (Exception error)
        {
            if (statusFile != null)
            {
                try { File.WriteAllText(statusFile, Json(new { error = error.Message }), Utf8); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
            if (!headless && statusFile == null)
                MessageBox.Show("无法启动拾光画册工坊。\n\n" + error.Message, Title,
                    MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    private static string ReadOption(string[] args, ref int index)
    {
        if (index + 1 >= args.Length || args[index + 1].Length == 0 || args[index + 1].StartsWith("--", StringComparison.Ordinal))
            throw new ArgumentException("缺少启动选项 " + args[index] + " 的值。");
        return args[++index];
    }

    private static bool TakeMutex(Mutex mutex)
    {
        try { return mutex.WaitOne(0); }
        catch (AbandonedMutexException) { return true; }
    }

    private static string Json(object data)
    {
        return new JavaScriptSerializer().Serialize(data);
    }

    private static string FindBrowser()
    {
        var roots = new[] { Environment.GetEnvironmentVariable("ProgramFiles(x86)"),
            Environment.GetEnvironmentVariable("ProgramFiles"),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) };
        foreach (string location in new[] { @"Microsoft\Edge\Application\msedge.exe", @"Google\Chrome\Application\chrome.exe" })
        {
            foreach (string root in roots)
            {
                if (String.IsNullOrEmpty(root)) continue;
                string candidate = Path.Combine(root, location);
                if (File.Exists(candidate)) return candidate;
            }

            string appPath = @"Software\Microsoft\Windows\CurrentVersion\App Paths\" + Path.GetFileName(location);
            foreach (RegistryHive hive in new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })
            foreach (RegistryView view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
            using (RegistryKey registry = RegistryKey.OpenBaseKey(hive, view))
            using (RegistryKey key = registry.OpenSubKey(appPath))
            {
                string candidate = key == null ? null : key.GetValue(null) as string;
                if (candidate != null && File.Exists(candidate.Trim('"'))) return candidate.Trim('"');
            }
        }
        return null;
    }

    private static void PrepareProfile(string profile)
    {
        string defaults = Path.Combine(profile, "Default");
        Directory.CreateDirectory(defaults);
        string firstRun = Path.Combine(profile, "First Run");
        string preferences = Path.Combine(defaults, "Preferences");
        if (!File.Exists(firstRun)) File.WriteAllBytes(firstRun, new byte[0]);
        if (!File.Exists(preferences))
            File.WriteAllText(preferences, "{\"background_mode\":{\"enabled\":false}}", Utf8);
    }

    private static void RunBrowser(string browser, string profile, LoopbackServer server, EventWaitHandle wake)
    {
        PrepareProfile(profile);
        string quotedProfile = profile.EndsWith("\\", StringComparison.Ordinal) ? profile + "\\" : profile;
        string arguments = "--app=" + server.Url + " --user-data-dir=\"" + quotedProfile + "\" --window-size=1440,920" +
            " --no-first-run --no-default-browser-check --disable-default-apps --disable-sync --disable-background-mode";
        if (String.Equals(Path.GetFileName(browser), "msedge.exe", StringComparison.OrdinalIgnoreCase))
            arguments += " --no-service-autorun --disable-features=msEdgeFRE,msEdgeOnRamp,msEdgeAccountConsistency";

        using (Process process = Process.Start(new ProcessStartInfo(browser, arguments) { UseShellExecute = false }))
        {
            var signals = new WaitHandle[] { server.StopSignal, wake };
            var sinceWindow = Stopwatch.StartNew();
            bool hadWindow = false;
            bool restore = false;
            try
            {
                while (!process.HasExited)
                {
                    List<IntPtr> windows = VisibleWindows(process.Id);
                    if (windows.Count != 0)
                    {
                        hadWindow = true;
                        sinceWindow.Restart();
                        if (restore)
                        {
                            IntPtr window = PrimaryWindow(windows);
                            if (IsIconic(window)) ShowWindow(window, 9);
                            BringWindowToTop(window);
                            if (!SetForegroundWindow(window) || GetForegroundWindow() != window)
                                SwitchToThisWindow(window, true);
                            restore = false;
                        }
                    }
                    else if (hadWindow && sinceWindow.ElapsedMilliseconds >= 1100) return;
                    else if (!hadWindow && sinceWindow.ElapsedMilliseconds >= 20000)
                        throw new InvalidOperationException("浏览器未能打开独立窗口。");

                    int signaled = WaitHandle.WaitAny(signals, 200);
                    if (signaled == 0) return;
                    if (signaled == 1) restore = true;
                }
                if (!hadWindow && !server.StopSignal.WaitOne(0))
                    throw new InvalidOperationException("浏览器在打开独立窗口前已退出。");
            }
            finally { CloseBrowser(process); }
        }
    }

    private static void CloseBrowser(Process process)
    {
        if (process.HasExited) return;
        foreach (IntPtr window in VisibleWindows(process.Id)) PostMessage(window, 0x0010, IntPtr.Zero, IntPtr.Zero);
        if (process.WaitForExit(2800)) return;
        // 这里只持有本次为独立配置目录启动的进程。
        try { process.Kill(); }
        catch (InvalidOperationException) { }
        process.WaitForExit(1500);
    }

    private static void RunTray(LoopbackServer server, EventWaitHandle wake)
    {
        Action open = () => Process.Start(new ProcessStartInfo(server.Url) { UseShellExecute = true });
        using (Icon icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath))
        using (var menu = new ContextMenuStrip())
        using (var tray = new NotifyIcon { Text = Title, Icon = icon, ContextMenuStrip = menu })
        using (var timer = new System.Windows.Forms.Timer { Interval = 200 })
        {
            menu.Items.Add("打开拾光画册工坊", null, (sender, args) => open());
            menu.Items.Add("退出服务", null, (sender, args) => Application.ExitThread());
            tray.DoubleClick += (sender, args) => open();
            timer.Tick += (sender, args) =>
            {
                if (server.StopSignal.WaitOne(0)) Application.ExitThread();
                else if (wake.WaitOne(0)) open();
            };
            tray.Visible = true;
            open();
            timer.Start();
            Application.Run();
            tray.Visible = false;
        }
    }

    private static List<IntPtr> VisibleWindows(int processId)
    {
        var windows = new List<IntPtr>();
        EnumWindows((window, data) =>
        {
            int owner;
            GetWindowThreadProcessId(window, out owner);
            if (owner == processId && IsWindowVisible(window) && GetWindowTextLength(window) > 0)
                windows.Add(window);
            return true;
        }, IntPtr.Zero);
        return windows;
    }

    private static IntPtr PrimaryWindow(List<IntPtr> windows)
    {
        foreach (IntPtr window in windows)
        {
            var text = new StringBuilder(256);
            if (GetWindowText(window, text, text.Capacity) > 0 && text.ToString().IndexOf(Title, StringComparison.Ordinal) >= 0)
                return window;
        }
        return windows[0];
    }

    private delegate bool WindowCallback(IntPtr window, IntPtr data);
    [DllImport("user32.dll")] private static extern bool EnumWindows(WindowCallback callback, IntPtr data);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out int processId);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowTextLength(IntPtr window);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder text, int length);
    [DllImport("user32.dll")] private static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] private static extern bool BringWindowToTop(IntPtr window);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern void SwitchToThisWindow(IntPtr window, bool altTab);
    [DllImport("user32.dll")] private static extern bool AllowSetForegroundWindow(int processId);
    [DllImport("user32.dll")] private static extern bool PostMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);

    private sealed class LoopbackServer : IDisposable
    {
        private static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" },
            { ".css", "text/css; charset=utf-8" }, { ".json", "application/json; charset=utf-8" },
            { ".png", "image/png" }, { ".webp", "image/webp" }, { ".svg", "image/svg+xml" },
            { ".ico", "image/x-icon" }, { ".woff2", "font/woff2" }
        };
        private static readonly byte[] Empty = new byte[0];
        private static readonly Encoding HeaderEncoding = Encoding.GetEncoding(28591);
        private readonly Dictionary<string, byte[]> files = new Dictionary<string, byte[]>(StringComparer.Ordinal);
        private readonly TcpListener listener;
        private readonly Thread acceptThread;
        private readonly string token;
        private readonly int port;
        private readonly int pid = Process.GetCurrentProcess().Id;
        private readonly object clientsLock = new object();
        private readonly HashSet<TcpClient> clients = new HashSet<TcpClient>();
        private bool closing;
        internal readonly ManualResetEvent StopSignal = new ManualResetEvent(false);

        internal string Url { get { return "http://127.0.0.1:" + port + "/"; } }

        internal LoopbackServer(int? requestedPort, string portFile)
        {
            using (Stream resource = Assembly.GetExecutingAssembly().GetManifestResourceStream("lumina.dist.zip"))
            using (var zip = new ZipArchive(resource, ZipArchiveMode.Read))
            {
                foreach (ZipArchiveEntry entry in zip.Entries)
                {
                    if (entry.Name.Length == 0) continue;
                    using (Stream contents = entry.Open())
                    using (var buffer = new MemoryStream((int)entry.Length))
                    {
                        contents.CopyTo(buffer);
                        files.Add("/" + entry.FullName, buffer.ToArray());
                    }
                }
            }
            if (!files.ContainsKey("/index.html")) throw new InvalidDataException("程序缺少工作室首页。");

            var randomBytes = new byte[32];
            using (var random = RandomNumberGenerator.Create()) random.GetBytes(randomBytes);
            token = BitConverter.ToString(randomBytes).Replace("-", "").ToLowerInvariant();

            listener = Listen(requestedPort, portFile);
            port = ((IPEndPoint)listener.LocalEndpoint).Port;
            if (!requestedPort.HasValue)
            {
                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(portFile));
                    File.WriteAllText(portFile, port.ToString(CultureInfo.InvariantCulture), Utf8);
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
            acceptThread = new Thread(Accept) { IsBackground = true };
            acceptThread.Start();
        }

        internal string Status()
        {
            return Json(new { port = port, pid = pid, token = token, url = Url, files = files.Count });
        }

        private static TcpListener Listen(int? requested, string portFile)
        {
            if (requested.HasValue) return Bind(requested.Value);
            var candidates = new List<int>();
            try
            {
                int previous;
                if (int.TryParse(File.ReadAllText(portFile, Utf8), out previous) && previous > 0 && previous <= 65535)
                    candidates.Add(previous);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            catch (DecoderFallbackException) { }
            for (int port = 48722; port <= 48740; port++)
                if (!candidates.Contains(port)) candidates.Add(port);
            foreach (int port in candidates)
            {
                try { return Bind(port); }
                catch (SocketException error)
                {
                    if (error.SocketErrorCode != SocketError.AddressAlreadyInUse &&
                        error.SocketErrorCode != SocketError.AccessDenied) throw;
                }
            }
            return Bind(0);
        }

        private static TcpListener Bind(int port)
        {
            var listener = new TcpListener(IPAddress.Loopback, port);
            try
            {
                listener.ExclusiveAddressUse = true;
                listener.Start();
                return listener;
            }
            catch { listener.Stop(); throw; }
        }

        private void Accept()
        {
            try
            {
                while (true)
                {
                    TcpClient client = listener.AcceptTcpClient();
                    lock (clientsLock)
                    {
                        if (closing || clients.Count >= 32) { client.Close(); continue; }
                        clients.Add(client);
                    }
                    ThreadPool.QueueUserWorkItem(_ => Serve(client));
                }
            }
            catch (SocketException) { }
            catch (InvalidOperationException) { }
        }

        private void Serve(TcpClient client)
        {
            bool stop = false;
            try
            {
                client.NoDelay = true;
                client.SendTimeout = 5000;
                using (NetworkStream stream = client.GetStream()) stop = Respond(client, stream);
            }
            catch (IOException) { }
            catch (SocketException) { }
            catch (ObjectDisposedException) { }
            finally
            {
                lock (clientsLock)
                {
                    clients.Remove(client);
                    client.Close();
                    if (stop && !closing) StopSignal.Set();
                }
            }
        }

        private bool Respond(TcpClient client, NetworkStream stream)
        {
            string headers = ReadHeaders(client, stream);
            if (headers == null) { Reply(stream, "400 Bad Request"); return false; }
            string[] lines = headers.Split(new[] { "\r\n" }, StringSplitOptions.None);
            string[] request = lines[0].Split(' ');
            if (request.Length != 3 || (request[2] != "HTTP/1.1" && request[2] != "HTTP/1.0"))
            {
                Reply(stream, "400 Bad Request");
                return false;
            }

            string host = null;
            for (int index = 1; index < lines.Length; index++)
            {
                string line = lines[index];
                int colon = line.IndexOf(':');
                if (colon > 0 && String.Equals(line.Substring(0, colon), "Host", StringComparison.OrdinalIgnoreCase))
                {
                    if (host != null) { Reply(stream, "400 Bad Request"); return false; }
                    host = line.Substring(colon + 1).Trim();
                }
            }
            if (host == null ? request[2] == "HTTP/1.1" :
                host != "127.0.0.1:" + port && !String.Equals(host, "localhost:" + port, StringComparison.OrdinalIgnoreCase))
            {
                Reply(stream, "400 Bad Request");
                return false;
            }

            string target = request[1];
            int queryAt = target.IndexOf('?');
            string path = DecodePath(queryAt < 0 ? target : target.Substring(0, queryAt));
            if (path == null || !path.StartsWith("/", StringComparison.Ordinal) ||
                path.IndexOfAny(new[] { '\\', ':', '\0' }) >= 0 || Array.IndexOf(path.Split('/'), "..") >= 0)
            {
                Reply(stream, "400 Bad Request");
                return false;
            }

            bool head = request[0] == "HEAD";
            if (path == "/__lumina_shutdown")
            {
                if (request[0] != "POST") Reply(stream, "405 Method Not Allowed", allow: "POST");
                else if (queryAt < 0 || !MatchesToken(target.Substring(queryAt + 1)))
                    Reply(stream, "403 Forbidden");
                else { Reply(stream, "204 No Content"); return true; }
                return false;
            }
            if (!head && request[0] != "GET")
            {
                Reply(stream, "405 Method Not Allowed", allow: "GET, HEAD");
                return false;
            }
            if (path == "/__lumina_health")
            {
                Reply(stream, "200 OK", Utf8.GetBytes(Json(new { ok = true, pid = pid, port = port, files = files.Count })),
                    MimeTypes[".json"], head: head);
                return false;
            }

            if (path == "/") path = "/index.html";
            byte[] data;
            if (!files.TryGetValue(path, out data)) { Reply(stream, "404 Not Found"); return false; }
            string type;
            if (!MimeTypes.TryGetValue(Path.GetExtension(path), out type)) type = "application/octet-stream";
            Reply(stream, "200 OK", data, type, path.StartsWith("/assets/", StringComparison.Ordinal), head);
            return false;
        }

        private bool MatchesToken(string query)
        {
            string expected = "token=" + token;
            if (query.Length != expected.Length) return false;
            int mismatch = 0;
            for (int i = 0; i < query.Length; i++) mismatch |= query[i] ^ expected[i];
            return mismatch == 0;
        }

        private static string ReadHeaders(TcpClient client, NetworkStream stream)
        {
            var buffer = new byte[16384];
            int length = 0;
            var elapsed = Stopwatch.StartNew();
            while (length < buffer.Length && elapsed.ElapsedMilliseconds < 5000)
            {
                client.ReceiveTimeout = Math.Max(1, 5000 - (int)elapsed.ElapsedMilliseconds);
                int read = stream.Read(buffer, length, buffer.Length - length);
                if (read == 0) return null;
                int start = Math.Max(0, length - 3);
                length += read;
                for (int i = start; i + 3 < length; i++)
                    if (buffer[i] == 13 && buffer[i + 1] == 10 && buffer[i + 2] == 13 && buffer[i + 3] == 10)
                        return HeaderEncoding.GetString(buffer, 0, i);
            }
            return null;
        }

        private static string DecodePath(string text)
        {
            var bytes = new byte[text.Length];
            int length = 0;
            for (int i = 0; i < text.Length; i++)
            {
                char value = text[i];
                if (value == '%')
                {
                    byte decoded;
                    if (i + 2 >= text.Length || !Byte.TryParse(text.Substring(i + 1, 2),
                        NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture, out decoded)) return null;
                    bytes[length++] = decoded;
                    i += 2;
                }
                else
                {
                    if (value < 33 || value >= 127 || value == '#') return null;
                    bytes[length++] = (byte)value;
                }
            }
            try { return Utf8.GetString(bytes, 0, length); }
            catch (DecoderFallbackException) { return null; }
        }

        private static void Reply(NetworkStream stream, string status, byte[] data = null,
            string type = "text/plain; charset=utf-8", bool immutable = false, bool head = false, string allow = null)
        {
            data = data ?? Empty;
            string headers = "HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + data.Length +
                "\r\nCache-Control: " + (immutable ? "public, max-age=31536000, immutable" : "no-cache") +
                "\r\nX-Content-Type-Options: nosniff\r\nX-Lumina-Atelier-Desktop: 1\r\nConnection: close\r\n" +
                (allow == null ? "" : "Allow: " + allow + "\r\n") + "\r\n";
            byte[] headerBytes = Encoding.ASCII.GetBytes(headers);
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (!head && data.Length != 0) stream.Write(data, 0, data.Length);
        }

        public void Dispose()
        {
            lock (clientsLock)
            {
                closing = true;
                listener.Stop();
                foreach (TcpClient client in clients) client.Close();
            }
            acceptThread.Join();
            StopSignal.Dispose();
        }
    }
}
