import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Building2,
  User,
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  BedDouble,
  Receipt,
  UserCheck,
  Clock,
  Check,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { MovingBackground } from "../../components/common/MovingBackground";
import { ThemeToggle } from "../../components/common/ThemeToggle";
import { useClerkConfig } from "../../components/auth/ClerkProviderWrapper";
import { PWAInstallPrompt } from "../../components/common/PWAInstallPrompt";
import { DotGridWaveLoader } from "../../components/common/DotGridWaveLoader";

export function LoginPage() {
  const { login, isAuthenticated, user, isLoading: authLoading } = useAuth();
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

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeFeatureTab, setActiveFeatureTab] = useState("inventory");

  const { isClerkConfigured, openConfigGuide, openClerkSignIn } = useClerkConfig();

  // If role is passed via query param (e.g. /login?role=owner or /login?role=warden or /login?role=customer)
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

  const handleClerkSignIn = async () => {
    localStorage.setItem("clerk_preferred_role", "customer");
    if (isClerkConfigured) {
      const opened = await openClerkSignIn({
        fallbackRedirectUrl: "/customer/home",
        signUpFallbackRedirectUrl: "/customer/home",
      });
      if (!opened) {
        navigate("/clerk/sign-in");
      }
    } else {
      openConfigGuide();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setIsLoading(true);

    try {
      const user = await login(email.trim(), password);
      if (user.must_change_password) {
        navigate("/change-password");
      } else if (user.role === "owner") {
        navigate("/owner/dashboard");
      } else if (user.role === "warden" || user.role === "staff") {
        navigate("/warden/dashboard");
      } else if (user.role === "customer" || user.role === "tenant") {
        navigate("/customer/home");
      } else {
        if (selectedRole === "warden") {
          navigate("/warden/dashboard");
        } else if (selectedRole === "owner") {
          navigate("/owner/dashboard");
        } else {
          navigate("/customer/home");
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.details?.[0]?.message ||
          "Invalid email or password. Please verify your credentials."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const featureShowcases = {
    inventory: {
      badge: "Role 1 · Owner Portal",
      title: "Real-Time Bed & Room Matrix",
      description: "Visual floor-by-floor occupancy map showing vacant, occupied, and maintenance beds across all branches in real time.",
      highlights: [
        "Instant bed assignment & dynamic rent tiering",
        "Color-coded occupancy status with zero double-booking",
        "Multi-property and multi-floor synchronization",
      ],
      preview: (
        <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200/60 dark:border-slate-800/60">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Floor 1 · Room 101 (Double Sharing)
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              50% Available
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">Bed A · Active</span>
              <span className="font-bold text-slate-800 dark:text-slate-100 block mt-0.5">Occupied</span>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold block mt-0.5">Verified Customer</span>
            </div>
            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-850 border border-dashed border-indigo-300 dark:border-indigo-700/80">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block">Bed B · Vacant</span>
              <span className="font-bold text-slate-800 dark:text-slate-200 block mt-0.5">Ready to Onboard</span>
              <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold block mt-0.5">Instant Check-in</span>
            </div>
          </div>
        </div>
      ),
    },
    billing: {
      badge: "Automated Finance",
      title: "Automated Rent Invoicing & Receipts",
      description: "Automated monthly rent cycles, prorated move-in billing, grace periods, Razorpay integration, and instant PDF receipts.",
      highlights: [
        "Prorated rent calculation on move-in day",
        "Razorpay online rent payments with instant webhook verification",
        "Automated PDF receipts and WhatsApp/Email delivery",
      ],
      preview: (
        <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200/60 dark:border-slate-800/60">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-indigo-500" />
              Current Rent Cycle
            </span>
            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">
              Auto-Generated
            </span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200/70 dark:border-slate-800">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Monthly Rent Invoice</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white block mt-0.5">₹12,000 / month</span>
            </div>
            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              Paid · Receipt Ready
            </span>
          </div>
        </div>
      ),
    },
    customer: {
      badge: "Role 2 · Customer Portal",
      title: "Direct Customer Self-Service",
      description: "Customers view bed allocation, pay rent invoices, download receipts, and submit service requests directly to the owner.",
      highlights: [
        "Instant PDF rent invoice & receipt downloads",
        "Direct issue reporting with photos and real-time updates",
        "Property notices and broadcast announcements",
      ],
      preview: (
        <div className="p-4 rounded-2xl bg-white/70 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200/60 dark:border-slate-800/60">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
              Customer Request #241
            </span>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              Owner Reviewing
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200/70 dark:border-slate-800 text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200 block">Wi-Fi router check — Room 204</span>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-[11px] text-slate-500">
              <span>Customer: Unit 204</span>
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">Direct to Owner</span>
            </div>
          </div>
        </div>
      ),
    },
  };

  const activeShowcase = featureShowcases[activeFeatureTab];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between relative overflow-x-hidden selection:bg-indigo-600 selection:text-white transition-colors duration-200 safe-top safe-bottom">
      {/* Dynamic Animated Background */}
      <MovingBackground />

      {/* Top Floating Glass Navigation Bar (PWA & Mobile Responsive, Perfect Fit) */}
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/60 dark:border-slate-800/60 transition-colors safe-top">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0 select-none">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/25 group-hover:scale-105 transition duration-200 shrink-0">
              <Building2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                PG Manager
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                v2.0
              </span>
            </div>
          </Link>

          {/* Right Nav Utilities */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              to="/"
              className="h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100/80 dark:hover:bg-slate-850/80 rounded-xl transition flex items-center justify-center whitespace-nowrap shrink-0"
            >
              ← Welcome
            </Link>

            <div className="hidden md:flex items-center gap-2 h-8 sm:h-9 px-3 rounded-xl bg-white/60 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200/80 dark:border-slate-800/80 text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
              <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>{getGreeting()}</span>
            </div>

            <ThemeToggle
              variant="icon"
              className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center p-0 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-xs shrink-0 cursor-pointer"
            />

            <Link
              to={`/register?role=${selectedRole}`}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 sm:h-9 px-3.5 rounded-xl bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 transition shadow-xs whitespace-nowrap shrink-0"
            >
              <span>Register</span>
              <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Showcase / Sign-in Console */}
      <main className="flex-1 flex items-center justify-center px-3 sm:px-6 lg:px-8 py-4 sm:py-6 relative z-10 w-full">
        <div className="w-full max-w-5xl">
          {/* Glassmorphic Multi-Pane Cockpit */}
          <div className="backdrop-blur-2xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl shadow-2xl shadow-slate-900/10 dark:shadow-slate-950/60 overflow-hidden relative">
            
            {/* Dynamic Ambient Aura Behind Card */}
            <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full blur-3xl pointer-events-none bg-indigo-500/20 dark:bg-indigo-500/15" />
            <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full blur-3xl pointer-events-none bg-purple-500/20 dark:bg-purple-500/15" />

            <div className="grid grid-cols-1 lg:grid-cols-12 relative z-10 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 dark:divide-slate-800/70">
              
              {/* =========================================================
                  DESKTOP SHOWCASE PANE (Hidden on mobile for fast touch sign-in)
                  ========================================================= */}
              <div className="hidden lg:flex lg:col-span-6 p-8 lg:p-10 flex-col justify-between bg-slate-50/50 dark:bg-slate-950/40">
                <div>
                  <div className="mb-5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 inline-block mb-2">
                      Two Dedicated Roles
                    </span>
                    <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                      Built for Property Owners & Resident Customers.
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                      Select your role to access your dedicated portal. Owners manage inventory and revenue; Customers track invoices and requests.
                    </p>
                  </div>

                  {/* Feature Dimension Tabs */}
                  <div className="grid grid-cols-3 gap-2 mb-5">
                    <button
                      type="button"
                      onClick={() => setActiveFeatureTab("inventory")}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                        activeFeatureTab === "inventory"
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <BedDouble className="w-4 h-4 mx-auto mb-1" />
                      <span className="text-[11px] font-bold block truncate">Bed Matrix</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveFeatureTab("billing")}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                        activeFeatureTab === "billing"
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <Receipt className="w-4 h-4 mx-auto mb-1" />
                      <span className="text-[11px] font-bold block truncate">Auto Billing</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveFeatureTab("customer")}
                      className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                        activeFeatureTab === "customer"
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                          : "bg-white/80 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                      }`}
                    >
                      <UserCheck className="w-4 h-4 mx-auto mb-1" />
                      <span className="text-[11px] font-bold block truncate">Customer Hub</span>
                    </button>
                  </div>

                  {/* Dynamic Showcase Card */}
                  <div className="mb-5">
                    {activeShowcase.preview}
                  </div>

                  {/* Highlights Bullet List */}
                  <div className="space-y-2">
                    {activeShowcase.highlights.map((highlight, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <div className="w-4 h-4 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                        <span>{highlight}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Left Footer Trust Badges */}
                <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>256-bit Encrypted Session</span>
                  </div>
                  <span className="font-mono text-[10px]">ROLE-ISOLATED PORTALS</span>
                </div>
              </div>

              {/* =========================================================
                  SIGN-IN CONSOLE (Direct full focus on mobile & desktop)
                  ========================================================= */}
              <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-between">
                <div>
                  {/* Console Header */}
                  <div className="mb-4 sm:mb-5">
                    <div className="flex items-center justify-between gap-2">
                      <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                        {selectedRole === "owner"
                          ? "Owner Sign In"
                          : selectedRole === "warden"
                          ? "Warden Sign In"
                          : "Customer Sign In"}
                      </h1>
                      <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 shrink-0">
                        <Sparkles className="w-3 h-3" />
                        {selectedRole === "owner" ? "Owner" : selectedRole === "warden" ? "Warden" : "Customer"}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                      {selectedRole === "owner"
                        ? "Enter your email & password to manage properties, rooms, beds & rent."
                        : selectedRole === "warden"
                        ? "Enter your warden email & password to track daily attendance, rooms, beds & payment status."
                        : "Sign in with Google or your customer email to view your bed & pay rent."}
                    </p>
                  </div>

                  {/* ===================================================
                      ROLE SELECTOR (1. Owner | 2. Warden | 3. Customer)
                      =================================================== */}
                  <div className="mb-4 sm:mb-5">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Select Portal Role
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

                  {/* Error Notification */}
                  {error && (
                    <div className="mb-4 sm:mb-5 p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-2xl flex items-start gap-2.5 animate-shake">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* =========================================================================
                      GOOGLE / CLERK SINGLE SIGN-ON (DISPLAYED FOR CUSTOMER ROLE ONLY)
                      For Owner Role: Hidden completely to enforce direct secure credentials
                      ========================================================================= */}
                  {selectedRole === "customer" && (
                    <div className="mb-4 sm:mb-5">
                      <button
                        type="button"
                        onClick={handleClerkSignIn}
                        className="w-full py-2.5 sm:py-3 px-4 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-850 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-750 font-semibold text-xs sm:text-sm rounded-xl shadow-xs transition flex items-center justify-center gap-2.5 cursor-pointer hover:border-indigo-400 group"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                        </svg>
                        <span>
                          Continue with <strong>Google / Clerk</strong>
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
                          Or sign in with email
                        </span>
                        <div className="flex-1 border-t border-slate-200/80 dark:border-slate-800"></div>
                      </div>
                    </div>
                  )}

                  {/* Sign In Form */}
                  <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
                    {/* Email Input */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        {selectedRole === "owner" ? "Owner Email" : "Customer Email"}
                      </label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-indigo-600 transition">
                          <Mail className="w-4 h-4" />
                        </div>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={selectedRole === "owner" ? "owner@property.com" : "customer@example.com"}
                          className="w-full pl-10 pr-3.5 py-2.5 sm:py-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-hidden focus:border-indigo-600 focus:ring-3 focus:ring-indigo-500/10 transition shadow-2xs"
                        />
                      </div>
                    </div>

                    {/* Password Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          Password
                        </label>
                        <Link
                          to={selectedRole === "customer" ? "/register?role=customer" : "/register?role=owner"}
                          className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-medium"
                        >
                          {selectedRole === "customer" ? "Forgot / Recreate?" : "Forgot?"}
                        </Link>
                      </div>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 group-focus-within:text-indigo-600 transition">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full pl-10 pr-10 py-2.5 sm:py-3 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-600 focus:outline-hidden focus:border-indigo-600 focus:ring-3 focus:ring-indigo-500/10 transition shadow-2xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember Device Checkbox (Default OFF) */}
                    <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded-md border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>Remember device</span>
                      </label>
                      <span className="text-[11px] font-medium text-slate-400">
                        {selectedRole === "owner" ? "Owner Mode" : "Customer Mode"}
                      </span>
                    </div>

                    {/* Primary Submit Button */}
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 sm:py-3.5 px-4 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-bold rounded-xl shadow-md shadow-indigo-600/25 transition duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-3"
                    >
                      {isLoading ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Verifying credentials...</span>
                        </div>
                      ) : (
                        <>
                          <span>
                            {selectedRole === "owner" ? "Sign In as Owner" : "Sign In as Customer"}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* Right Bottom Footer Links */}
                <div className="mt-6 sm:mt-8 pt-4 sm:pt-5 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    {selectedRole === "owner"
                      ? "New PG owner? "
                      : selectedRole === "warden"
                      ? "New warden? "
                      : "New customer? "}
                    <Link
                      to={`/register?role=${selectedRole}`}
                      className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {selectedRole === "owner"
                        ? "Create Owner Account"
                        : selectedRole === "warden"
                        ? "Create Warden Account"
                        : "Create Customer Account"}
                    </Link>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>MongoDB Atlas Live Replica</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer Info Strip */}
      <footer className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 text-center text-xs text-slate-400 dark:text-slate-500 relative z-10 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-200/50 dark:border-slate-800/50">
        <div>
          © 2026 PG Manager. Real-Time Hostel & PG Property Management Platform.
        </div>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">Privacy Policy</span>
          <span>•</span>
          <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">Terms of Service</span>
          <span>•</span>
          <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">Support Desk</span>
        </div>
      </footer>

      {/* PWA Install Banner */}
      <PWAInstallPrompt />
    </div>
  );
}

export default LoginPage;
