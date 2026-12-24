using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;

// Only inspect the executable path of candidates. Never open game memory.
internal static class ProcessWatch {
    [DllImport("kernel32.dll")]
    static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder path, ref int length);
    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);

    delegate bool WindowVisitor(IntPtr hwnd,IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowVisitor visitor, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out int pid);

    static void Main() {
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var roots=new List<string>();
        var steamIds = new HashSet<uint>();
        string line;
        while ((line = Console.ReadLine()) != null)
        {
            string item=Encoding.UTF8.GetString(Convert.FromBase64String(line));
            if(item.StartsWith("#")){
                uint id;
                if(uint.TryParse(item.Substring(1),out id) && id>0)steamIds.Add(id);
            }
            else if(item.StartsWith("@"))roots.Add(item.Substring(1));else names.Add(item);
        }
        if (names.Count == 0 && roots.Count==0 && steamIds.Count==0) return;
        using (var parent = Process.GetProcessById(int.Parse(Environment.GetEnvironmentVariable("SAVEPOINT_PID")))) {
            int desktopSession=parent.SessionId;
            do {
                bool steamRunning=false;
                var paths = new HashSet<string>();
                var visible = new HashSet<int>();
                if (roots.Count > 0) EnumWindows((hwnd, data) => {
                    if (IsWindowVisible(hwnd)) {
                        int pid;
                        GetWindowThreadProcessId(hwnd, out pid);
                        visible.Add(pid);
                    }
                    return true;
                }, IntPtr.Zero);
                foreach (var proc in Process.GetProcesses()) using (proc) {
                    try {
                        string name=proc.ProcessName;
                        if (steamIds.Count>0 && String.Equals(name,"steam",StringComparison.OrdinalIgnoreCase) && proc.SessionId==desktopSession) steamRunning=true;
                        bool explicitName=names.Contains(name);
                        if ((!explicitName && !visible.Contains(proc.Id)) || proc.SessionId!=desktopSession)continue;
                        var handle = OpenProcess(0x1000, false, proc.Id); // PROCESS_QUERY_LIMITED_INFORMATION
                        if (handle == IntPtr.Zero) continue;
                        try {
                            int length = 32768;
                            var path = new StringBuilder(length);
                            if (!QueryFullProcessImageName(handle, 0, path, ref length)) continue;
                            string file = path.ToString();
                            if (explicitName || (roots.Exists(root => file.StartsWith(root, StringComparison.OrdinalIgnoreCase)) && proc.MainWindowHandle != IntPtr.Zero))
                                paths.Add(Convert.ToBase64String(Encoding.UTF8.GetBytes(file)));
                        } finally { CloseHandle(handle); }
                    } catch (System.ComponentModel.Win32Exception) {} catch (InvalidOperationException) { /* Process already exited. */ }
                }
                // Ignore stale Running flags left behind after the Steam client exits.
                if (steamRunning) foreach(uint steamId in steamIds)try{
                    using(var key=Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam\Apps\"+steamId)){
                        if(key!=null && Object.Equals(key.GetValue("Running"),1))
                            paths.Add(Convert.ToBase64String(Encoding.UTF8.GetBytes("#"+steamId)));
                    }
                }catch(UnauthorizedAccessException){}catch(System.IO.IOException){}catch(System.Security.SecurityException){}
                Console.WriteLine(string.Join(",", paths));
            } while (!parent.WaitForExit(3000));
        }
    }
}
