import React, { createContext, useContext, useEffect, useState } from "react";
import { ClerkProvider, useUser, useClerk } from "@clerk/react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/client";

export const ClerkConfigContext = createContext({
  isClerkConfigured: false,
  publishableKey: "",
  openConfigGuide: () => {},
  openClerkSignIn: () => false,
  clerkSignOut: async () => {},
});

export function useClerkConfig() {
  return useContext(ClerkConfigContext);
}

// Internal sync component that connects Clerk sessions with FastAPI Beanie backend
function ClerkSyncBridge() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { setAuthSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isSyncingRef = React.useRef(false);
  const syncedKeyRef = React.useRef("");

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !user) {
      syncedKeyRef.current = "";
      return;
    }

    const preferredRole = (localStorage.getItem("clerk_preferred_role") || "customer").toLowerCase();
    const syncKey = `${user.id}_${preferredRole}`;

    // Prevent redundant sync runs or navigation loops for the same session & role
    if (syncedKeyRef.current === syncKey) {
      return;
    }

    let currentPgUser = null;
    let currentPgToken = null;
    try {
      const stored = localStorage.getItem("pg_user");
      if (stored) currentPgUser = JSON.parse(stored);
      currentPgToken = localStorage.getItem("pg_token");
    } catch {
      currentPgUser = null;
    }

    const currentClerkId = currentPgUser?.clerk_id;
    const currentRole = (currentPgUser?.role || "").toLowerCase();
    const currentPath = location.pathname;

    const isAuthRoute =
      currentPath === "/login" ||
      currentPath === "/register" ||
      currentPath.startsWith("/clerk") ||
      currentPath === "/";

    const needsRoleSync = currentRole !== preferredRole;
    const needsInitialSync = currentClerkId !== user.id || !currentPgToken;

    // If already fully synchronized and on an application portal, lock key and return
    if (!needsInitialSync && !needsRoleSync && !isAuthRoute) {
      syncedKeyRef.current = syncKey;
      return;
    }

    if (isSyncingRef.current) return;

    const syncWithBackend = async () => {
      try {
        isSyncingRef.current = true;
        const email = user.primaryEmailAddress?.emailAddress;
        if (!email) {
          syncedKeyRef.current = syncKey;
          return;
        }

        const res = await api.post("/auth/clerk-sync", {
          clerk_id: user.id,
          email,
          name: user.fullName || user.firstName || "User",
          phone: user.primaryPhoneNumber?.phoneNumber || "",
          role: preferredRole,
        });

        const { access_token, refresh_token: refToken, user: dbUser } = res.data;
        setAuthSession(access_token, dbUser, refToken);
        syncedKeyRef.current = syncKey;

        // Redirect directly to the appropriate portal
        const targetPath =
          dbUser.role === "owner"
            ? "/owner/dashboard"
            : dbUser.role === "warden" || dbUser.role === "staff"
            ? "/warden/dashboard"
            : "/customer/home";
        navigate(targetPath, { replace: true });
      } catch (err) {
        console.error("Failed to sync Clerk user with backend:", err);
        // Mark as synced to prevent spinning the CPU / IPC loop on network errors
        syncedKeyRef.current = syncKey;
      } finally {
        isSyncingRef.current = false;
      }
    };

    syncWithBackend();
  }, [isLoaded, isSignedIn, user, location.pathname, navigate, setAuthSession]);

  return null;
}

function ClerkProviderInner({ children, contextValue }) {
  const clerk = useClerk();
  const navigate = useNavigate();
  const { setAuthSession } = useAuth();

  const augmentedContext = {
    ...contextValue,
    openClerkSignIn: async (options = {}) => {
      try {
        if (!clerk) return false;

        // In Clerk single-session mode, openSignIn throws if a user session is already active.
        if (clerk.user || clerk.session) {
          let currentPgUser = null;
          let currentPgToken = null;
          try {
            const stored = localStorage.getItem("pg_user");
            if (stored) currentPgUser = JSON.parse(stored);
            currentPgToken = localStorage.getItem("pg_token");
          } catch {
            currentPgUser = null;
          }

          // If the existing Clerk user is already synchronized, navigate straight to their home portal
          if (currentPgToken && currentPgUser && currentPgUser.clerk_id === clerk.user?.id) {
            const target = currentPgUser.role === "owner" ? "/owner/dashboard" : "/customer/home";
            navigate(target, { replace: true });
            return true;
          }

          // If session exists in Clerk but not synced in AuthContext, sync immediately and navigate!
          try {
            const preferredRole = (localStorage.getItem("clerk_preferred_role") || "customer").toLowerCase();
            const email = clerk.user?.primaryEmailAddress?.emailAddress;
            if (email) {
              const res = await api.post("/auth/clerk-sync", {
                clerk_id: clerk.user.id,
                email,
                name: clerk.user.fullName || clerk.user.firstName || "User",
                phone: clerk.user.primaryPhoneNumber?.phoneNumber || "",
                role: preferredRole,
              });
              const { access_token, refresh_token: refToken, user: dbUser } = res.data;
              setAuthSession(access_token, dbUser, refToken);
              const target = dbUser.role === "owner" ? "/owner/dashboard" : "/customer/home";
              navigate(target, { replace: true });
              return true;
            }
          } catch (syncErr) {
            console.warn("Immediate sync failed, clearing stale Clerk session:", syncErr);
            await clerk.signOut();
          }
        }

        if (clerk.openSignIn) {
          clerk.openSignIn(options);
          return true;
        }
      } catch (err) {
        console.warn("Clerk openSignIn error:", err);
        const errStr = String(err?.message || err);
        if (
          err?.code === "cannot_render_single_session_enabled" ||
          errStr.includes("single_session")
        ) {
          try {
            await clerk.signOut();
            clerk.openSignIn(options);
            return true;
          } catch (retryErr) {
            console.warn("Clerk openSignIn retry failed:", retryErr);
          }
        }
      }
      return false;
    },
    clerkSignOut: async () => {
      try {
        if (clerk && clerk.signOut) {
          await clerk.signOut();
        }
      } catch (err) {
        console.warn("Clerk signOut error:", err);
      }
    },
  };

  return (
    <ClerkConfigContext.Provider value={augmentedContext}>
      <ClerkSyncBridge />
      {children}
    </ClerkConfigContext.Provider>
  );
}

export function ClerkProviderWrapper({ children }) {
  const rawKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || "";
  const isClerkConfigured =
    Boolean(rawKey) &&
    (rawKey.startsWith("pk_test_") || rawKey.startsWith("pk_live_")) &&
    !rawKey.includes("your_clerk_publishable_key");

  const [guideModalOpen, setGuideModalOpen] = useState(false);

  const contextValue = {
    isClerkConfigured,
    publishableKey: rawKey,
    openConfigGuide: () => setGuideModalOpen(true),
    clerkSignOut: async () => {},
  };

  if (!isClerkConfigured) {
    return (
      <ClerkConfigContext.Provider value={contextValue}>
        {children}
        {guideModalOpen && (
          <ClerkConfigModal onClose={() => setGuideModalOpen(false)} />
        )}
      </ClerkConfigContext.Provider>
    );
  }

  return (
    <ClerkProvider publishableKey={rawKey}>
      <ClerkProviderInner contextValue={contextValue}>
        {children}
      </ClerkProviderInner>
    </ClerkProvider>
  );
}

// Informative Guide Modal when user clicks Clerk without setting key
export function ClerkConfigModal({ onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 sm:p-7 shadow-2xl relative text-left">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-lg">
            🔐
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Connect Clerk Authentication
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              One-click setup for Google, Social & Passwordless Login
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
          Clerk is integrated into this application! To connect your own live Clerk
          dashboard and allow Google/Social sign-in:
        </p>

        <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 list-decimal pl-4 mb-5">
          <li>
            Go to{" "}
            <a
              href="https://dashboard.clerk.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 dark:text-indigo-400 font-semibold underline"
            >
              dashboard.clerk.com
            </a>{" "}
            and create or select your application.
          </li>
          <li>
            Navigate to <strong>API Keys</strong> and copy your{" "}
            <strong>Publishable Key</strong> (starts with <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded font-mono">pk_test_...</code>).
          </li>
          <li>
            Open <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded font-mono text-indigo-600 dark:text-indigo-400 font-bold">client/.env</code> and paste your key:
            <pre className="mt-2 p-2.5 bg-slate-900 text-slate-100 rounded-xl font-mono text-[11px] overflow-x-auto select-all">
              VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key_here
            </pre>
          </li>
          <li>Save the file and refresh the browser.</li>
        </ol>

        <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-xl text-indigo-800 dark:text-indigo-300 text-xs mb-5">
          💡 <strong>Tip:</strong> In the meantime, you can also sign in or register with your email and password directly on the login page!
        </div>

        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
