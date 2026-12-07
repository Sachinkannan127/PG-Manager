import React, { useState, useEffect } from "react";
import { Download, X, Smartphone, Sparkles } from "lucide-react";
import { promptPWAInstall, isStandaloneMode } from "../../registerServiceWorker";

export function PWAInstallPrompt() {
  const [canInstall, setCanInstall] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    return sessionStorage.getItem("pwa_install_dismissed") === "true";
  });

  useEffect(() => {
    if (isStandaloneMode()) {
      setCanInstall(false);
      return;
    }

    const handleInstallReady = () => {
      if (!sessionStorage.getItem("pwa_install_dismissed")) {
        setCanInstall(true);
      }
    };

    const handleAppInstalled = () => {
      setCanInstall(false);
    };

    window.addEventListener("pwa-install-ready", handleInstallReady);
    window.addEventListener("pwa-installed", handleAppInstalled);

    return () => {
      window.removeEventListener("pwa-install-ready", handleInstallReady);
      window.removeEventListener("pwa-installed", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    const accepted = await promptPWAInstall();
    if (accepted) {
      setCanInstall(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    setCanInstall(false);
    sessionStorage.setItem("pwa_install_dismissed", "true");
  };

  if (!canInstall || dismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:w-96 z-50 animate-slide-up">
      <div className="bg-slate-900/95 dark:bg-slate-900/95 text-white backdrop-blur-xl border border-indigo-500/30 rounded-2xl p-4 shadow-2xl shadow-indigo-950/40 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="PG Manager App Icon"
            className="w-10 h-10 rounded-xl shadow-md shrink-0 border border-white/20"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-xs tracking-tight">Install PG Manager</span>
              <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-300 bg-indigo-500/25 px-1.5 py-0.2 rounded border border-indigo-400/30">
                App
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-tight mt-0.5">
              Install to your home screen for full-screen offline access.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleInstallClick}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold shadow-md shadow-indigo-600/30 transition flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
          <button
            onClick={handleDismiss}
            title="Dismiss"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default PWAInstallPrompt;

