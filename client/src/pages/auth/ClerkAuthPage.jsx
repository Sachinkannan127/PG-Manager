import React, { useEffect } from "react";
import { SignIn, SignUp, useUser } from "@clerk/react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, User, ArrowLeft, Loader2, Lock, ShieldCheck } from "lucide-react";
import { MovingBackground } from "../../components/common/MovingBackground";
import { ThemeToggle } from "../../components/common/ThemeToggle";
import { useTheme } from "../../context/ThemeContext";
import { DotGridWaveLoader } from "../../components/common/DotGridWaveLoader";

export function ClerkSignInPage() {
  const { isDark } = useTheme();
  const { isLoaded, isSignedIn, user } = useUser();
  const navigate = useNavigate();

  const targetPath = "/customer/home";

  useEffect(() => {
    localStorage.setItem("clerk_preferred_role", "customer");
  }, []);

  // If user is already signed into Clerk, redirect smoothly to their customer portal
  useEffect(() => {
    if (isLoaded && isSignedIn && user) {
      const timer = setTimeout(() => {
        navigate(targetPath, { replace: true });
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [isLoaded, isSignedIn, user, navigate, targetPath]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between relative overflow-x-hidden">
      <MovingBackground />

      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-3 flex items-center justify-between relative z-20">
        <Link
          to="/login"
          className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Login</span>
        </Link>
        <ThemeToggle variant="floating" />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 relative z-10">
        <div className="flex flex-col items-center">
          <div className="mb-3 flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <User className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-lg text-slate-900 dark:text-white">
              PG Manager
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
              Customer Portal (Role 2)
            </span>
          </div>

          {isSignedIn ? (
            /* Active customer session redirect state */
            <div className="p-6 bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl text-center max-w-sm w-full">
              <DotGridWaveLoader
                size="sm"
                message="Connecting to Customer Portal..."
                submessage={`Signed in as ${user?.fullName || user?.primaryEmailAddress?.emailAddress || "Resident"}`}
              />
            </div>
          ) : (
            <div className="shadow-2xl rounded-2xl overflow-hidden">
              <SignIn
                routing="path"
                path="/clerk/sign-in"
                signUpUrl="/clerk/sign-up"
                forceRedirectUrl="/customer/home"
                fallbackRedirectUrl="/customer/home"
                appearance={{
                  baseTheme: undefined,
                  elements: {
                    card: isDark ? "bg-slate-900 border border-slate-800 text-white" : "bg-white border border-slate-200",
                  },
                }}
              />
            </div>
          )}

          <div className="mt-4 text-center">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              💡 Resident customer self-service: pay rent, view room allocation & track requests.
            </p>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-slate-400 relative z-10">
        Secured by Clerk Identity & Access Management
      </footer>
    </div>
  );
}

export function ClerkSignUpPage() {
  const { isDark } = useTheme();
  const { isLoaded, isSignedIn, user } = useUser();
  const navigate = useNavigate();

  const targetPath = "/customer/home";

  useEffect(() => {
    localStorage.setItem("clerk_preferred_role", "customer");
  }, []);

  useEffect(() => {
    if (isLoaded && isSignedIn && user) {
      const timer = setTimeout(() => {
        navigate(targetPath, { replace: true });
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [isLoaded, isSignedIn, user, navigate, targetPath]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between relative overflow-x-hidden">
      <MovingBackground />

      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-3 flex items-center justify-between relative z-20">
        <Link
          to="/register"
          className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Register</span>
        </Link>
        <ThemeToggle variant="floating" />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 relative z-10">
        <div className="flex flex-col items-center">
          <div className="mb-3 flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <User className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-lg text-slate-900 dark:text-white">
              PG Manager
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
              Customer Registration (Role 2)
            </span>
          </div>

          {isSignedIn ? (
            /* Active session redirect state */
            <div className="p-6 bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl text-center max-w-sm w-full">
              <DotGridWaveLoader
                size="sm"
                message="Connecting to Customer Portal..."
                submessage={`Signed in as ${user?.fullName || user?.primaryEmailAddress?.emailAddress || "Resident"}`}
              />
            </div>
          ) : (
            <div className="shadow-2xl rounded-2xl overflow-hidden">
              <SignUp
                routing="path"
                path="/clerk/sign-up"
                signInUrl="/clerk/sign-in"
                forceRedirectUrl="/customer/home"
                fallbackRedirectUrl="/customer/home"
                appearance={{
                  baseTheme: undefined,
                  elements: {
                    card: isDark ? "bg-slate-900 border border-slate-800 text-white" : "bg-white border border-slate-200",
                  },
                }}
              />
            </div>
          )}

          <div className="mt-4 text-center">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              💡 Register as a resident customer to view your tenancy details, invoices & pay rent.
            </p>
          </div>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-slate-400 relative z-10">
        Secured by Clerk Identity & Access Management
      </footer>
    </div>
  );
}
