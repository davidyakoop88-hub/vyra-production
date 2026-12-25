// VYRA — Copyright (c) 2026 VYRA. Alla rättigheter förbehållna. Proprietär kod, se LICENSE.
//
// HJÄLPPROGRAM SOM UPPDATERAR STORE-APPEN GENOM MICROSOFTS EGET API (Windows.Services.Store).
// Electron når inte det API:t. Programmet laddar aldrig ner något själv: Microsoft Store hämtar,
// kontrollerar och installerar det signerade paketet. Körs som barnprocess till VYRA och får då
// paketets identitet; utan identitet svarar det "fel" och gör ingenting.
//
//   uppdaterare.exe kolla                  -> "finns" | "ingen" | "inte-tyst" | "fel ..."
//   uppdaterare.exe installera [starta]    -> "hamtar N" ... "installerar", "klart"; Windows avslutar VYRA
//   uppdaterare.exe mellan|vakt <familj> <gammalt paketnamn> <pid>   (interna, startas av "installera starta")
//
// Byggs med csc ur .NET Framework 4, som finns i varje Windows 10/11 (se bygg-uppdaterare.js). C# 5.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using Windows.Foundation;
using Windows.Services.Store;

static class Uppdaterare
{
    static string logg;

    static int Main(string[] arg)
    {
        logg = Environment.GetEnvironmentVariable("VYRA_UPPDATERARE_LOGG");
        try
        {
            string lage = arg.Length > 0 ? arg[0] : "";
            if (lage == "kolla") return Kolla();
            if (lage == "installera") return Installera(arg.Length > 1 && arg[1] == "starta");
            if (lage == "mellan" && arg.Length == 4) return Mellan(arg[1], arg[2], arg[3]);
            if (lage == "vakt" && arg.Length == 4) return Vakt(arg[1], arg[2], int.Parse(arg[3]));
            Skriv("fel okant lage");
            return 2;
        }
        catch (Exception e)
        {
            Skriv("fel " + e.GetType().Name + " 0x" + e.HResult.ToString("X8"));
            return 1;
        }
    }

    static void Skriv(string rad)
    {
        try { Console.Out.WriteLine(rad); Console.Out.Flush(); } catch { }
        if (!String.IsNullOrEmpty(logg))
            try { File.AppendAllText(logg, DateTime.Now.ToString("HH:mm:ss.fff") + " [" + Process.GetCurrentProcess().Id + "] " + rad + "\r\n"); } catch { }
    }

    // ---- Butiken -------------------------------------------------------------------------------

    static IReadOnlyList<StorePackageUpdate> Uppdateringar(StoreContext butik)
    {
        var svar = butik.GetAppAndOptionalStorePackageUpdatesAsync();
        Vanta(svar, 30000);
        return svar.GetResults();
    }

    static void Vanta(IAsyncInfo jobb, int ms)
    {
        var tid = Stopwatch.StartNew();
        while (jobb.Status == AsyncStatus.Started)
        {
            if (tid.ElapsedMilliseconds > ms) { jobb.Cancel(); throw new TimeoutException(); }
            Thread.Sleep(50);
        }
        if (jobb.Status == AsyncStatus.Error) throw jobb.ErrorCode;
        if (jobb.Status == AsyncStatus.Canceled) throw new OperationCanceledException();
    }

    static int Kolla()
    {
        var butik = StoreContext.GetDefault();
        if (Uppdateringar(butik).Count == 0) { Skriv("ingen"); return 0; }
        // Falskt när kunden stängt av automatiska uppdateringar i Store eller kör på mobilnät med
        // datamätning. Då respekteras det valet.
        Skriv(butik.CanSilentlyDownloadStorePackageUpdates ? "finns" : "inte-tyst");
        return 0;
    }

    static int Installera(bool starta)
    {
        var butik = StoreContext.GetDefault();
        var nya = Uppdateringar(butik);
        if (nya.Count == 0) { Skriv("ingen"); return 0; }
        if (!butik.CanSilentlyDownloadStorePackageUpdates) { Skriv("inte-tyst"); return 0; }

        Skriv("hamtar 0");
        var hamta = butik.TrySilentDownloadStorePackageUpdatesAsync(nya);
        int forra = 0;
        hamta.Progress = (jobb, lage) =>
        {
            int procent = (int)Math.Round(Math.Max(0, Math.Min(1, lage.PackageDownloadProgress)) * 100);
            if (procent > forra) { forra = procent; Skriv("hamtar " + procent); }
        };
        Vanta(hamta, 15 * 60000);
        var utfall = hamta.GetResults().OverallState;
        if (utfall != StorePackageUpdateState.Completed) { Skriv("fel hamtning " + utfall); return 1; }

        Process vakt = null;
        if (starta) vakt = StartaVakt();
        Skriv("installerar");
        try
        {
            // Windows avslutar VYRA när paketet byts, och ofta det här programmet också. Men inte alltid:
            // skarpt prov 2026-12-25 (1.2.11 till 1.2.13) gav "Completed" hit, och då ska vakten LEVA.
            var installera = butik.TrySilentDownloadAndInstallStorePackageUpdatesAsync(nya);
            Vanta(installera, 5 * 60000);
            var resultat = installera.GetResults().OverallState;
            if (resultat == StorePackageUpdateState.Completed) { Skriv("klart"); return 0; }
            Skriv("fel installation " + resultat);
        }
        catch { StoppaVakt(vakt); throw; }
        StoppaVakt(vakt);
        return 1;
    }

    // ---- Omstarten -----------------------------------------------------------------------------
    // Windows stänger allt som hör till paketet, så den som ska öppna VYRA igen måste stå utanför.
    // Vakten är en kopia av det här programmet, startad utan paketets identitet.
    //
    // DET BEHÖVS ETT MELLANSTEG. Regeln för om ett program hamnar utanför paketet gäller programmets
    // BARN, inte programmet självt (uppmätt 2026-12-25: vakten låg kvar i paketet när den startades
    // direkt). "mellan" får regeln, startar vakten utanför och lämnar tillbaka dess nummer.

    // Bytet uteblev: VYRA lever och startar som vanligt. Vakten får då inte öppna en andra kopia.
    static void StoppaVakt(Process vakt)
    {
        if (vakt != null) try { vakt.Kill(); } catch { }
    }

    static Process StartaVakt()
    {
        try
        {
            var id = Windows.ApplicationModel.Package.Current.Id;
            string kopia = Path.Combine(Windows.Storage.ApplicationData.Current.TemporaryFolder.Path, "vyra-omstart.exe");
            File.Copy(Process.GetCurrentProcess().MainModule.FileName, kopia, true);
            string rad = "\"" + kopia + "\" mellan " + id.FamilyName + " " + id.FullName + " " + Process.GetCurrentProcess().Id;
            int pid;
            using (var mellan = Process.GetProcessById(StartaMedUtbrytning(rad)))
            {
                IntPtr handtag = mellan.Handle; // hålls öppet, annars går slutkoden inte att läsa
                if (!mellan.WaitForExit(10000)) throw new TimeoutException();
                pid = Slutkod(handtag);
            }
            if (pid <= 0) throw new InvalidOperationException();
            Skriv("vakt " + pid);
            return Process.GetProcessById(pid);
        }
        catch (Exception e) { Skriv("vakt-fel 0x" + e.HResult.ToString("X8")); throw; }
    }

    static int Mellan(string familj, string gammalt, string foralder)
    {
        try
        {
            var start = new ProcessStartInfo(Process.GetCurrentProcess().MainModule.FileName, "vakt " + familj + " " + gammalt + " " + foralder);
            start.UseShellExecute = false;
            start.CreateNoWindow = true;
            using (var vakt = Process.Start(start)) return vakt.Id;
        }
        catch { return -1; }
    }

    static int Slutkod(IntPtr process)
    {
        int kod;
        return GetExitCodeProcess(process, out kod) ? kod : -1;
    }

    static int Vakt(string familj, string gammalt, int foralder)
    {
        Skriv("vakt igang, i paketet: " + HarPaket());
        var tid = Stopwatch.StartNew();
        try { Process.GetProcessById(foralder).WaitForExit(6 * 60000); } catch (ArgumentException) { }
        // Paketet kan sakna namn i några ögonblick medan det byts.
        while (tid.ElapsedMilliseconds < 8 * 60000)
        {
            string nu = Installerat(familj);
            if (nu != null && nu != gammalt) { Skriv("vakt: nytt paket efter " + tid.ElapsedMilliseconds + " ms"); break; }
            Thread.Sleep(300);
        }
        // Även när bytet uteblev ska VYRA öppnas: kunden startade appen och ska inte stå utan den.
        for (int i = 0; i < 20; i++)
        {
            int hr = Oppna(familj + "!VYRA");
            if (hr >= 0) { Skriv("vakt: VYRA oppnad"); return 0; }
            Skriv("vakt: kunde inte oppna 0x" + hr.ToString("X8"));
            Thread.Sleep(1000);
        }
        return 1;
    }

    static string Installerat(string familj)
    {
        uint antal = 0, langd = 0;
        GetPackagesByPackageFamily(familj, ref antal, null, ref langd, IntPtr.Zero);
        if (antal == 0 || langd == 0) return null;
        var namn = new IntPtr[antal];
        IntPtr text = Marshal.AllocHGlobal((int)langd * 2);
        try
        {
            if (GetPackagesByPackageFamily(familj, ref antal, namn, ref langd, text) != 0 || antal == 0) return null;
            return Marshal.PtrToStringUni(namn[0]);
        }
        finally { Marshal.FreeHGlobal(text); }
    }

    static bool HarPaket()
    {
        uint langd = 0;
        return GetCurrentPackageFullName(ref langd, IntPtr.Zero) != 15700; // APPMODEL_ERROR_NO_PACKAGE
    }

    static int Oppna(string aumid)
    {
        uint pid;
        var oppnare = (IApplicationActivationManager)new ApplicationActivationManager();
        return oppnare.ActivateApplication(aumid, null, 0, out pid);
    }

    static int StartaMedUtbrytning(string kommandorad)
    {
        IntPtr storlek = IntPtr.Zero;
        InitializeProcThreadAttributeList(IntPtr.Zero, 1, 0, ref storlek);
        IntPtr lista = Marshal.AllocHGlobal(storlek), policy = Marshal.AllocHGlobal(4);
        try
        {
            if (!InitializeProcThreadAttributeList(lista, 1, 0, ref storlek)) throw new System.ComponentModel.Win32Exception();
            Marshal.WriteInt32(policy, 1); // PROCESS_CREATION_DESKTOP_APP_BREAKAWAY_ENABLE_PROCESS_TREE
            if (!UpdateProcThreadAttribute(lista, 0, new IntPtr(0x00020012), policy, new IntPtr(4), IntPtr.Zero, IntPtr.Zero))
                throw new System.ComponentModel.Win32Exception();
            var start = new STARTUPINFOEX();
            start.cb = Marshal.SizeOf(typeof(STARTUPINFOEX));
            start.lista = lista;
            PROCESS_INFORMATION ny;
            var rad = new System.Text.StringBuilder(kommandorad);
            const uint UTOKAD = 0x00080000, UR_JOBBET = 0x01000000;
            string katalog = Environment.GetFolderPath(Environment.SpecialFolder.System);
            if (!CreateProcess(null, rad, IntPtr.Zero, IntPtr.Zero, false, UTOKAD | UR_JOBBET, IntPtr.Zero, katalog, ref start, out ny)
                && !CreateProcess(null, rad, IntPtr.Zero, IntPtr.Zero, false, UTOKAD, IntPtr.Zero, katalog, ref start, out ny))
                throw new System.ComponentModel.Win32Exception();
            CloseHandle(ny.trad); CloseHandle(ny.process);
            return ny.pid;
        }
        finally { Marshal.FreeHGlobal(policy); Marshal.FreeHGlobal(lista); }
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct STARTUPINFOEX
    {
        public int cb; public IntPtr r1, skrivbord, titel; public int x, y, bredd, hojd, tx, ty, farg, flaggor;
        public short visa, r2; public IntPtr r3, inn, ut, fel; public IntPtr lista;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct PROCESS_INFORMATION { public IntPtr process, trad; public int pid, tid; }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CreateProcess(string app, System.Text.StringBuilder rad, IntPtr p, IntPtr t, bool arv, uint flaggor, IntPtr miljo, string katalog, ref STARTUPINFOEX start, out PROCESS_INFORMATION ny);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool InitializeProcThreadAttributeList(IntPtr lista, int antal, int flaggor, ref IntPtr storlek);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool UpdateProcThreadAttribute(IntPtr lista, uint flaggor, IntPtr attribut, IntPtr varde, IntPtr storlek, IntPtr r1, IntPtr r2);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process, out int kod);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern int GetPackagesByPackageFamily(string familj, ref uint antal, [Out] IntPtr[] namn, ref uint langd, IntPtr text);
    [DllImport("kernel32.dll")] static extern int GetCurrentPackageFullName(ref uint langd, IntPtr namn);

    [ComImport, Guid("2e941141-7f97-4756-ba1d-9decde894a3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IApplicationActivationManager
    {
        [PreserveSig] int ActivateApplication([MarshalAs(UnmanagedType.LPWStr)] string aumid, [MarshalAs(UnmanagedType.LPWStr)] string arg, int val, out uint pid);
    }
    [ComImport, Guid("45BA127D-10A8-46EA-8AB7-56EA9078943C")]
    class ApplicationActivationManager { }
}
