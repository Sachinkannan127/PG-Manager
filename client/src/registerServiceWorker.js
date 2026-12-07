// Progressive Web App (PWA) Service Worker Registration & Install Hook

let deferredInstallPrompt = null;

export function registerServiceWorker() {
  if (typeof window === "undefined") {
    return;
  }

  // In development mode, automatically unregister active service workers to prevent Vite HMR / dev reload conflicts
  if (import.meta.env.DEV) {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().then((success) => {
            if (success) {
              console.debug("[PWA] Unregistered dev service worker on localhost");
            }
          });
        }
      });
    }
  } else if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          // Check for updates periodically
          registration.onupdatefound = () => {
            const installingWorker = registration.installing;
            if (installingWorker) {
              installingWorker.onstatechange = () => {
                if (installingWorker.state === "installed" && navigator.serviceWorker.controller) {
                  // New content is available
                  window.dispatchEvent(new CustomEvent("pwa-update-available"));
                }
              };
            }
          };
        })
        .catch((error) => {
          console.warn("[PWA] Service Worker registration skipped:", error);
        });
    });
  }

  // Capture install prompt event for custom install UI
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    window.dispatchEvent(new CustomEvent("pwa-install-ready", { detail: e }));
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    window.dispatchEvent(new CustomEvent("pwa-installed"));
  });
}

export function promptPWAInstall() {
  if (!deferredInstallPrompt) {
    return false;
  }
  deferredInstallPrompt.prompt();
  return deferredInstallPrompt.userChoice.then((choiceResult) => {
    deferredInstallPrompt = null;
    return choiceResult.outcome === "accepted";
  });
}

export function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true ||
    document.referrer.includes("android-app://")
  );
}
