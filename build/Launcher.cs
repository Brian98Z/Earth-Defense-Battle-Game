using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("地球守卫战")]
[assembly: AssemblyVersion("1.0.0.0")]

class Launcher {
    [STAThread]
    static void Main() {
        try {
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string root = Path.Combine(local, "EarthGuard", "438904b04f7ca190");
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("game.zip"))
            using (var game = new ZipArchive(stream)) {
                foreach (var entry in game.Entries) {
                    string file = Path.Combine(root, entry.FullName);
                    Directory.CreateDirectory(Path.GetDirectoryName(file));
                    if (!File.Exists(file) || new FileInfo(file).Length != entry.Length)
                        entry.ExtractToFile(file, true);
                }
            }
            string page = Path.Combine(root, "地球守卫战", "index.html");
            foreach (var folder in new [] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.LocalApplicationData }) {
                string edge = Path.Combine(Environment.GetFolderPath(folder), @"Microsoft\Edge\Application\msedge.exe");
                if (!File.Exists(edge)) continue;
                Process.Start(new ProcessStartInfo(edge, "--app=\"" + new Uri(page).AbsoluteUri + "\" --start-maximized --autoplay-policy=no-user-gesture-required") { UseShellExecute = false });
                return;
            }
            Process.Start(page);
        } catch (Exception error) {
            MessageBox.Show(error.Message, "地球守卫战 · 启动失败");
        }
    }
}
