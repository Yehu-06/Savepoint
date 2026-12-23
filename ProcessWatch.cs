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

    static void Main() {
        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        string line;
        while ((line = Console.ReadLine()) != null)
            names.Add(Encoding.UTF8.GetString(Convert.FromBase64String(line)));
        if (names.Count == 0) return;
        using (var parent = Process.GetProcessById(int.Parse(Environment.GetEnvironmentVariable("SAVEPOINT_PID")))) {
            do {
                var paths = new HashSet<string>();
                foreach (var proc in Process.GetProcesses()) using (proc) {
                    try {
                        if (!names.Contains(proc.ProcessName)) continue;
                        var handle = OpenProcess(0x1000, false, proc.Id); // PROCESS_QUERY_LIMITED_INFORMATION
                        if (handle == IntPtr.Zero) continue;
                        try {
                            int length = 32768;
                            var path = new StringBuilder(length);
                            if (QueryFullProcessImageName(handle, 0, path, ref length))
                                paths.Add(Convert.ToBase64String(Encoding.UTF8.GetBytes(path.ToString())));
                        } finally { CloseHandle(handle); }
                    } catch (InvalidOperationException) { /* Process already exited. */ }
                }
                Console.WriteLine(string.Join(",", paths));
            } while (!parent.WaitForExit(5000));
        }
    }
}
