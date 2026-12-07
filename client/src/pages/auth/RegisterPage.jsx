import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Building2, Lock, Mail, User, Phone, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { MovingBackground } from "../../components/common/MovingBackground";
import { ThemeToggle } from "../../components/common/ThemeToggle";
import { useClerkConfig } from "../../components/auth/ClerkProviderWrapper";
import { PWAInstallPrompt } from "../../components/common/PWAInstallPrompt";
import { DotGridWaveLoader } from "../../components/common/DotGridWaveLoader";

export function RegisterPage() {
  const { register, isAuthenticated, user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleQuery = searchParams.get("role");

  // Redirect if already authenticated based on role (wait for AuthContext to finish initial loading)
  useEffect(() => {
    if (!authLoading && isAuthenticated && user) {
      const rawRole = (user.role || "").trim().toLowerCase();
      const userRole =
        rawRole === "tenant" || rawRole === "customer"
          ? "customer"
          : rawRole === "warden" || rawRole === "staff"
          ? "warden"
          : rawRole;
      if (userRole === "owner") {
        navigate("/owner/dashboard", { replace: true });
      } else if (userRole === "warden") {
        navigate("/warden/dashboard", { replace: true });
      } else if (userRole === "customer") {
        navigate("/customer/home", { replace: true });
      }
    }
  }, [authLoading, isAuthenticated, user, navigate]);

  if (authLoading) {
    return (
      <DotGridWaveLoader
        fullscreen
        message="Verifying session..."
        submessage="Checking existing credentials"
      />
    );
  }

  // Roles: 1. Owner | 2. Warden | 3. Customer
  const [selectedRole, setSelectedRole] = useState(() => {
    if (roleQuery === "owner" || roleQuery === "warden" || roleQuery === "customer") return roleQuery;
    return localStorage.getItem("clerk_preferred_role") || "owner";
  });

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { isClerkConfigured, openConfigGuide, openClerkSignIn } = useClerkConfig();

  useEffect(() => {
    if (roleQuery === "owner" || roleQuery === "warden" || roleQuery === "customer") {
      setSelectedRole(roleQuery);
      localStorage.setItem("clerk_preferred_role", roleQuery);
    }
  }, [roleQuery]);

  const handleRoleChange = (role) => {
    setSelectedRole(role);
    localStorage.setItem("clerk_preferred_role", role);
  };

  useEffect(() => {
    localStorage.setItem("clerk_preferred_role", selectedRole);
  }, [selectedRole]);

  const handleClerkSignUp = async () => {
    localStorage.setItem("clerk_preferred_role", "customer");
    if (isClerkConfigured) {
      const opened = await openClerkSignIn({
        fallbackRedirectUrl: "/customer/home",
        signUpFallbackRedirectUrl: "/customer/home",
      });
      if (!opened) {
        navigate("/clerk/sign-up");
      }
    } else {
      openConfigGuide();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      await register(formData.name, formData.email, formData.phone, formData.password, selectedRole);
      if (selectedRole === "owner") {
        navigate("/owner/dashboard");
      } else if (selectedRole === "warden") {
        navigate("/warden/dashboard");
      } else {
        navigate("/customer/home");
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.details?.[0]?.message ||
          "Registration failed. Please check your information and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between relative overflow-hidden transition-colors safe-top safe-bottom">
      {/* Top Header Bar (Perfect Fit) */}
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/60 dark:border-slate-800/60 transition-colors safe-top">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link
            to="/"
            className="h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100/80 dark:hover:bg-slate-850/80 rounded-xl transition flex items-center justify-center whitespace-nowrap shrink-0"
          >
            ← Welcome
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              to="/login"
              className="h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100/80 dark:hover:bg-slate-850/80 rounded-xl transition flex items-center justify-center whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
            <ThemeToggle
              variant="icon"
              className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center p-0 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-xs shrink-0 cursor-pointer"
            />
          </div>
        </div>
      </header>

      {/* Dynamic Moving Background (Orbs, Grid Drift & Rising Particles) */}
      <MovingBackground />

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center relative z-10 pt-10 sm:pt-0">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white mx-auto mb-3 shadow-md shadow-indigo-500/25">
          {selectedRole === "owner" ? (
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
          ) : selectedRole === "warden" ? (
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
          ) : (
            <User className="w-5 h-5 sm:w-6 sm:h-6" />
          )}
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {selectedRole === "owner"
            ? "Create Owner Account"
            : selectedRole === "warden"
            ? "Create Warden Account"
            : "Create or Recreate Customer Account"}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 px-2">
          {selectedRole === "owner"
            ? "Set up your PG management portal with email credentials to add properties, rooms, beds & customers."
            : selectedRole === "warden"
            ? "Set up your Warden staff credentials to manage daily resident attendance, rooms, beds & rent monitoring."
            : "Register freshly or recreate/setup your resident account to view your bed allocation & pay rent."}
        </p>
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl py-6 sm:py-8 px-5 sm:px-8 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 shadow-2xl shadow-slate-900/5 dark:shadow-slate-950/50">
          
          {/* ===================================================
              ROLE SELECTOR (1. Owner | 2. Warden | 3. Customer)
              =================================================== */}
          <div className="mb-4 sm:mb-5">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Select Your Role
              </label>
              <span className="text-[10px] text-slate-400">3 Portals</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 shadow-inner">
              {/* 1. Owner Button */}
              <button
                type="button"
                onClick={() => handleRoleChange("owner")}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs transition duration-150 cursor-pointer ${
                  selectedRole === "owner"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-2 ring-indigo-500/20"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-900/60"
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Owner</span>
              </button>

              {/* 2. Warden Button */}
              <button
                type="button"
                onClick={() => handleRoleChange("warden")}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs transition duration-150 cursor-pointer ${
                  selectedRole === "warden"
                    ? "bg-amber-600 text-white shadow-md shadow-amber-600/25 ring-2 ring-amber-500/20"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-900/60"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Warden</span>
              </button>

              {/* 3. Customer Button */}
              <button
                type="button"
                onClick={() => handleRoleChange("customer")}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-bold text-xs transition duration-150 cursor-pointer ${
                  selectedRole === "customer"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25 ring-2 ring-indigo-500/20"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-900/60"
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Customer</span>
              </button>
            </div>
          </div>

          {/* =========================================================================
              GOOGLE / CLERK SINGLE SIGN-ON (DISPLAYED FOR CUSTOMER ROLE ONLY)
              For Owner Role: Hidden completely to enforce direct secure credentials
              ========================================================================= */}
          {selectedRole === "customer" && (
            <div className="mb-4 sm:mb-5">
              <button
                type="button"
                onClick={handleClerkSignUp}
                className="w-full py-2.5 sm:py-3 px-4 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-850 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-750 font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2.5 cursor-pointer hover:border-indigo-400 group"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                </svg>
                <span>
                  Sign up with <strong>Google / Clerk</strong>
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold border hidden sm:inline ${
                  isClerkConfigured
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800"
                    : "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800"
                }`}>
                  {isClerkConfigured ? "Live SSO" : "Setup Key"}
                </span>
              </button>
              <div className="flex items-center my-3 sm:my-3.5">
                <div className="flex-1 border-t border-slate-200/80 dark:border-slate-800"></div>
                <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Or register with customer email
                </span>
                <div className="flex-1 border-t border-slate-200/80 dark:border-slate-800"></div>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-xl flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={
                    selectedRole === "owner"
                      ? "Property Owner Name"
                      : selectedRole === "warden"
                      ? "Warden Staff Name"
                      : "Resident Customer Name"
                  }
                  className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-sm focus:outline-hidden focus:border-indigo-600 focus:ring-3 focus:ring-indigo-500/10 transition shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                {selectedRole === "owner"
                  ? "Owner Email Address"
                  : selectedRole === "warden"
                  ? "Warden Email Address"
                  : "Customer Email Address"}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={
                    selectedRole === "owner"
                      ? "owner@property.com"
                      : selectedRole === "warden"
                      ? "warden@example.com"
                      : "customer@example.com"
                  }
                  className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-sm focus:outline-hidden focus:border-indigo-600 focus:ring-3 focus:ring-indigo-500/10 transition shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Phone Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+919876543210"
                  className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-sm focus:outline-hidden focus:border-indigo-600 focus:ring-3 focus:ring-indigo-500/10 transition shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder="At least 6 characters"
                  className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-sm focus:outline-hidden focus:border-indigo-600 focus:ring-3 focus:ring-indigo-500/10 transition shadow-2xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 sm:py-3.5 px-4 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-bold rounded-xl shadow-md shadow-indigo-600/25 transition duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-3"
            >
              {isLoading ? (
                "Creating Account..."
              ) : (
                <>
                  <span>
                    {selectedRole === "owner"
                      ? "Register as Owner"
                      : selectedRole === "warden"
                      ? "Register as Warden"
                      : "Create / Recreate Customer Account"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-slate-200/80 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{" "}
            <Link to={`/login?role=${selectedRole}`} className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
              Sign in &rarr;
            </Link>
          </div>
        </div>

        <div className="mt-5 sm:mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Role-isolated portals: Owner, Warden, and Customer</span>
        </div>
      </div>

      {/* PWA Install Banner */}
      <PWAInstallPrompt />
    </div>
  );
}

export default RegisterPage;
