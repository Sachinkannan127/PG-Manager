import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  User,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  BedDouble,
  Receipt,
  Sparkles,
  CreditCard,
  MessageSquareWarning,
  Bell,
  ChevronDown,
  Check,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { MovingBackground } from "../../components/common/MovingBackground";
import { ThemeToggle } from "../../components/common/ThemeToggle";
import { PWAInstallPrompt } from "../../components/common/PWAInstallPrompt";

const STAGGERED_ROTATING_WORDS = [
  "Operations Cloud",
  "for Property Owners 🏢",
  "for Hostel Wardens 🛡️",
  "for Resident Customers 👤",
  "with Live Attendance ✋",
  "with Instant UPI Rent 💳",
  "with Room & Bed Grid 🛏️",
  "Zero Double Booking ✨",
];

export function WelcomePage() {
  const { isAuthenticated, user, isOwner, isWarden, isCustomer } = useAuth();
  const navigate = useNavigate();

  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [typedText, setTypedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentPhrase = STAGGERED_ROTATING_WORDS[phraseIndex];
    let timer;

    if (!isDeleting) {
      if (typedText.length < currentPhrase.length) {
        const typingSpeed = 65 + Math.random() * 25;
        timer = setTimeout(() => {
          setTypedText(currentPhrase.slice(0, typedText.length + 1));
        }, typingSpeed);
      } else {
        timer = setTimeout(() => {
          setIsDeleting(true);
        }, 1900);
      }
    } else {
      if (typedText.length > 0) {
        timer = setTimeout(() => {
          setTypedText(currentPhrase.slice(0, typedText.length - 1));
        }, 32);
      } else {
        setIsDeleting(false);
        setPhraseIndex((prev) => (prev + 1) % STAGGERED_ROTATING_WORDS.length);
      }
    }

    return () => clearTimeout(timer);
  }, [typedText, isDeleting, phraseIndex]);

  const homePath = isOwner
    ? "/owner/dashboard"
    : isWarden
    ? "/warden/dashboard"
    : isCustomer
    ? "/customer/home"
    : "/login";

  const faqs = [
    {
      q: "What are the three dedicated roles in PG Manager?",
      a: "The platform operates with 3 dedicated roles: 1. Owner (for property owners and administrative executives with full portfolio control over properties, rooms, beds, automated billing, and revenue metrics), 2. Warden (for hostel supervisors to record daily roll-call attendance, manage room-wise allocations, record cash rent payments, and resolve facility complaints), and 3. Customer (for hostel/PG residents with self-service daily presence check-in, leave requests, Razorpay online rent payment, and maintenance tickets).",
    },
    {
      q: "How does role-based access control (RBAC) work across the 3 roles?",
      a: "Each role has its own protected portal with strict data isolation: Owners access /owner, Wardens access /warden, and Customers access /customer. Wardens and Owners collaborate on attendance and facility management while keeping tenant personal data strictly isolated.",
    },
    {
      q: "How does the Bed Matrix prevent double booking?",
      a: "Every bed slot is backed by a partial unique database index in MongoDB that guarantees only one active tenancy can exist for a specific bed at any given timestamp. The floor-by-floor matrix updates instantly across all user sessions.",
    },
    {
      q: "How does automated rent invoicing and proration work?",
      a: "Rent cycles are generated automatically every month. For mid-month move-ins, proration calculates the exact dues based on remaining days in that month. Grace periods and automated daily late fee capping ensure transparent billing.",
    },
    {
      q: "Can residents report maintenance issues directly to the warden and owner?",
      a: "Yes! Customers can submit complaints with category tagging, urgency levels, and descriptions. Issues are routed directly to both the warden and property owner consoles with real-time status tracking, comments, and a 48-hour resolution window.",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between relative overflow-x-hidden selection:bg-indigo-600 selection:text-white transition-colors duration-200 safe-top safe-bottom">
      {/* Dynamic Animated Background */}
      <MovingBackground />

      {/* =========================================================================
          TOP NAVIGATION BAR (Mobile & PWA Responsive, Perfect Fit Sticky Navbar)
          ========================================================================= */}
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl bg-white/80 dark:bg-slate-950/80 border-b border-slate-200/60 dark:border-slate-800/60 transition-colors safe-top">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0 select-none">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/25 group-hover:scale-105 transition duration-200 shrink-0">
              <Building2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-extrabold text-sm sm:text-base lg:text-lg tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                PG Manager
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Cloud v2.0
              </span>
            </div>
          </Link>

          {/* Center Quick Navigation Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition whitespace-nowrap">
              Features
            </a>
            <a href="#security" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition whitespace-nowrap">
              Security
            </a>
            <a href="#faqs" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition whitespace-nowrap">
              FAQs
            </a>
          </nav>

          {/* Right Navigation Controls (Unified height, zero wrap, perfect alignment) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle
              variant="icon"
              className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center p-0 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-xs shrink-0 cursor-pointer"
            />

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <Link
                  to="/login"
                  className="hidden sm:inline-flex h-8 sm:h-9 px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition items-center justify-center whitespace-nowrap shrink-0"
                >
                  Switch
                </Link>
                <Link
                  to={homePath}
                  className="h-8 sm:h-9 px-3 sm:px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>Launch {isOwner ? "Owner" : isWarden ? "Warden" : "Customer"}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <Link
                  to="/login"
                  className="h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100/80 dark:hover:bg-slate-850/80 rounded-xl transition flex items-center justify-center whitespace-nowrap shrink-0"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="h-8 sm:h-9 px-3 sm:px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-bold shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* =========================================================================
          MAIN HERO SECTION
          ========================================================================= */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 py-6 sm:py-16 relative z-10 max-w-7xl mx-auto w-full">
        
        {/* Already Logged In Quick Notification Banner */}
        {isAuthenticated && (
          <div className="w-full max-w-4xl mb-6 sm:mb-8 p-3.5 sm:p-4 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/80 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 text-left">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                {isOwner ? <Building2 className="w-5 h-5" /> : <User className="w-5 h-5" />}
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  Welcome back, {user?.name || "User"}!
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Logged in as a verified{" "}
                  <strong className="text-indigo-600 dark:text-indigo-400 capitalize">
                    {user?.role || "user"}
                  </strong>.
                </p>
              </div>
            </div>
            <Link
              to={homePath}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5 shrink-0"
            >
              <span>
                Launch {isOwner ? "Owner Dashboard" : isWarden ? "Warden Desk" : "Customer Portal"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Hero Title & Subtitle */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-16">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/80 mb-4 sm:mb-5 shadow-xs">
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>Dedicated 3-Role Architecture</span>
          </div>

          <h1 className="text-2xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
            <span className="inline-flex flex-wrap items-center justify-center gap-x-2 sm:gap-x-3.5">
              {["Smart", "Hostel", "&", "PG"].map((word, idx) => (
                <span
                  key={idx}
                  className="inline-block animate-word-stagger"
                  style={{ animationDelay: `${idx * 140}ms` }}
                >
                  {word}
                </span>
              ))}
            </span>{" "}
            <br className="hidden sm:inline" />
            <span className="mt-1 sm:mt-2 text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-500 inline-flex items-center justify-center min-h-[1.25em]">
              <span>{typedText}</span>
              <span className="inline-block w-[3px] sm:w-[4px] h-[0.85em] ml-1.5 bg-indigo-600 dark:bg-purple-400 rounded-full animate-cursor-blink" />
            </span>
          </h1>

          <p className="text-xs sm:text-base lg:text-lg text-slate-600 dark:text-slate-300 mt-3.5 sm:mt-5 leading-relaxed max-w-2xl mx-auto px-2">
            Run your properties with total clarity. Empower your staff and residents with dedicated consoles.
            Engineered for 3 distinct roles: <strong>1. Owner</strong>, <strong>2. Warden</strong>, and <strong>3. Customer</strong>.
          </p>

          {/* Hero CTAs */}
          <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full sm:w-auto px-4">
            <Link
              to="/login"
              className="w-full sm:w-auto px-6 py-3 sm:py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-xs sm:text-sm font-bold shadow-lg shadow-indigo-600/25 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Sign In to Portal</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register"
              className="w-full sm:w-auto px-6 py-3 sm:py-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm font-semibold transition text-center cursor-pointer shadow-xs"
            >
              Create Account
            </Link>
          </div>
        </div>

        {/* =========================================================================
            KEY PLATFORM METRICS STRIP (Responsive 2x2 grid on mobile)
            ========================================================================= */}
        <div className="w-full max-w-5xl grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4 mb-12 sm:mb-16">
          <div className="p-3.5 sm:p-5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 text-center shadow-xs">
            <span className="text-xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 block">
              100%
            </span>
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mt-1">
              Zero Double Booking
            </span>
          </div>

          <div className="p-3.5 sm:p-5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 text-center shadow-xs">
            <span className="text-xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 block">
              Real-Time
            </span>
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mt-1">
              Live Occupancy Matrix
            </span>
          </div>

          <div className="p-3.5 sm:p-5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 text-center shadow-xs">
            <span className="text-xl sm:text-3xl font-extrabold text-purple-600 dark:text-purple-400 block">
              Instant
            </span>
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mt-1">
              PDF Rent Receipts
            </span>
          </div>

          <div className="p-3.5 sm:p-5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 text-center shadow-xs">
            <span className="text-xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 block">
              3 Roles
            </span>
            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mt-1">
              Owner · Warden · Customer
            </span>
          </div>
        </div>

        {/* =========================================================================
            THREE DEDICATED APPLICATION ROLES SHOWCASE SECTION
            ========================================================================= */}
        <div className="w-full max-w-6xl mb-14 sm:mb-20">
          <div className="text-center mb-8 sm:mb-12">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 inline-block mb-1.5">
              Role-Based Access Control
            </span>
            <h3 className="text-xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 dark:text-white">
              Three Dedicated Consoles. One Unified Platform.
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl mx-auto px-2">
              Every user gets a tailored interface with specialized workflows, real-time alerts, and zero clutter.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
            {/* Role 1: Owner */}
            <div className="rounded-3xl p-6 bg-white/80 dark:bg-slate-900/80 border border-indigo-200/80 dark:border-indigo-900/40 shadow-lg shadow-indigo-500/5 hover:border-indigo-500/60 transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/30 group-hover:scale-105 transition">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    Role 1 · Admin
                  </span>
                </div>
                <h4 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                  Property Owner
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4 leading-relaxed">
                  Full portfolio management, revenue tracking, room & bed capacities, and automatic billing cycles.
                </p>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pb-6 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Multi-property portfolio management</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Live room & bed floor matrix</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Monthly rent invoices & proration</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>1-step atomic tenant onboarding</span>
                  </li>
                </ul>
              </div>
              <div className="space-y-2 pt-2">
                <Link
                  to="/login?role=owner"
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <span>Sign In as Owner</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/register?role=owner"
                  className="w-full py-2 px-4 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 text-xs font-semibold transition text-center block border border-slate-200 dark:border-slate-700"
                >
                  Register PG Property
                </Link>
              </div>
            </div>

            {/* Role 2: Warden */}
            <div className="rounded-3xl p-6 bg-white/80 dark:bg-slate-900/80 border border-amber-200/80 dark:border-amber-900/40 shadow-lg shadow-amber-500/5 hover:border-amber-500/60 transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-md shadow-amber-600/30 group-hover:scale-105 transition">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    Role 2 · Operations
                  </span>
                </div>
                <h4 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                  Hostel Warden
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4 leading-relaxed">
                  On-site daily roll-call attendance, room-wise customer tracking, cash collection, and resolving issues.
                </p>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pb-6 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Daily attendance (Present/Absent/Leave/Late)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Room-wise PG customer register</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Manual cash rent payment recording</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Real-time resident complaints resolution</span>
                  </li>
                </ul>
              </div>
              <div className="space-y-2 pt-2">
                <Link
                  to="/login?role=warden"
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <span>Sign In as Warden</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/register?role=warden"
                  className="w-full py-2 px-4 rounded-xl bg-slate-50 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition text-center block border border-slate-200 dark:border-slate-800"
                >
                  Register as Warden
                </Link>
              </div>
            </div>

            {/* Role 3: Customer */}
            <div className="rounded-3xl p-6 bg-white/80 dark:bg-slate-900/80 border border-emerald-200/80 dark:border-emerald-900/40 shadow-lg shadow-emerald-500/5 hover:border-emerald-500/60 transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/30 group-hover:scale-105 transition">
                    <User className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    Role 3 · Resident
                  </span>
                </div>
                <h4 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                  Hostel Customer
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4 leading-relaxed">
                  Self-service portal for residents: instant presence check-in, Razorpay UPI rent payments, and tickets.
                </p>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pb-6 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>✋ 1-Click daily presence self check-in</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Online Razorpay & UPI rent payments</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Instant digital rent receipts</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Facility maintenance request tracking</span>
                  </li>
                </ul>
              </div>
              <div className="space-y-2 pt-2">
                <Link
                  to="/login?role=customer"
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <span>Sign In as Customer</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to="/register?role=customer"
                  className="w-full py-2 px-4 rounded-xl bg-slate-50 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition text-center block border border-slate-200 dark:border-slate-800"
                >
                  Create Customer Account
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SIX CORE PLATFORM PILLARS GRID
            ========================================================================= */}
        <div id="features" className="w-full max-w-5xl mb-12 sm:mb-16 scroll-mt-20">
          <div className="text-center mb-8 sm:mb-10">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 inline-block mb-1.5">
              Comprehensive Suite
            </span>
            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Engineered for Every Aspect of Property Life
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xl mx-auto px-2">
              Everything needed to operate PGs and hostels at peak efficiency:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {/* Feature 1 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2.5 sm:space-y-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <BedDouble className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Live Bed & Floor Matrix
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Color-coded occupancy maps showing occupied, vacant, and maintenance beds floor by floor in real time.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2.5 sm:space-y-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Receipt className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Automated Rent Cycles
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Generates monthly invoices automatically with mid-month proration, grace periods, and late fee caps.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2.5 sm:space-y-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Online Razorpay Payments
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Customers pay rent online via UPI, Cards, and Netbanking with webhook-verified instant credit.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2.5 sm:space-y-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-600/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <MessageSquareWarning className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Direct Service Desk
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Residents report plumbing, electrical, and wifi issues directly to the owner with photo logs and 48h reopen window.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2.5 sm:space-y-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Digital Notice Board
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Broadcast property rules, festival notices, and emergency announcements instantly to resident portals.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white/75 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2.5 sm:space-y-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-rose-600/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                MongoDB Replica Set RBAC
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                ACID transactions for multi-document onboarding. Strict tenant isolation ensures customers never see other data.
              </p>
            </div>
          </div>
        </div>

        {/* =========================================================================
            SECURITY & ENTERPRISE COMPLIANCE CALLOUT
            ========================================================================= */}
        <div id="security" className="w-full max-w-5xl mb-12 sm:mb-16 scroll-mt-20 p-5 sm:p-8 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-indigo-900/90 to-slate-950/90 text-white border border-indigo-500/20 shadow-xl relative overflow-hidden">
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="md:col-span-8 space-y-2.5 sm:space-y-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 bg-indigo-500/20 px-2.5 py-1 rounded-md border border-indigo-400/20 inline-block">
                Enterprise Reliability
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Built on MongoDB Atlas Live Replica Set & Secure APIs
              </h3>
              <p className="text-xs text-indigo-100/80 leading-relaxed max-w-xl">
                Every onboarding, move-out, and rent payment operates within strict multi-document ACID transactions.
                Rate-limited endpoints, JWT bearer tokens, bcrypt hash verification, and zero hardcoded secrets.
              </p>
            </div>
            <div className="md:col-span-4 flex flex-col gap-2 sm:gap-2.5 text-xs text-indigo-200">
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Zero Cross-Tenant Data Leakage</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Razorpay Webhook Signature Verified</span>
              </div>
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>256-Bit Encrypted Session Cookies</span>
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            FREQUENTLY ASKED QUESTIONS (FAQ) ACCORDION
            ========================================================================= */}
        <div id="faqs" className="w-full max-w-4xl mb-12 sm:mb-16 scroll-mt-20">
          <div className="text-center mb-6 sm:mb-8">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 inline-block mb-1.5">
              Clear Answers
            </span>
            <h3 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 px-2">
              Everything you need to know about the two roles and platform workflows:
            </p>
          </div>

          <div className="space-y-2.5 sm:space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 overflow-hidden shadow-xs transition"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                    className="w-full p-3.5 sm:p-5 flex items-center justify-between text-left gap-3 sm:gap-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-850/60 transition"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                        isOpen ? "rotate-180 text-indigo-600 dark:text-indigo-400" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-3.5 sm:px-5 pb-4 sm:pb-5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/60 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* =========================================================================
            BOTTOM CALL-TO-ACTION (CTA) BANNER
            ========================================================================= */}
        <div className="w-full max-w-4xl p-6 sm:p-10 rounded-2xl sm:rounded-3xl bg-indigo-600 text-white text-center shadow-2xl shadow-indigo-600/25 relative overflow-hidden mb-8 sm:mb-12">
          <div className="relative z-10 max-w-xl mx-auto space-y-3 sm:space-y-4">
            <h3 className="text-xl sm:text-3xl font-extrabold tracking-tight">
              Ready to Access Your Portal?
            </h3>
            <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed px-2">
              Select your role below to navigate directly to the login console and launch your dashboard.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3">
              <Link
                to="/login?role=owner"
                className="w-full sm:w-auto px-5 py-3 bg-white text-indigo-700 hover:bg-indigo-50 font-bold text-xs sm:text-sm rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                <span>1. Owner Sign In</span>
              </Link>
              <Link
                to="/login?role=warden"
                className="w-full sm:w-auto px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-slate-950" />
                <span>2. Warden Sign In</span>
              </Link>
              <Link
                to="/login?role=customer"
                className="w-full sm:w-auto px-5 py-3 bg-indigo-700 hover:bg-indigo-800 text-white border border-indigo-400/30 font-bold text-xs sm:text-sm rounded-xl shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>3. Customer Sign In</span>
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* =========================================================================
          COMPREHENSIVE FOOTER
          ========================================================================= */}
      <footer className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/50 dark:border-slate-800/50 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-6 sm:mb-8">
          <div>
            <div className="flex items-center gap-2.5 mb-2.5">
              <div className="w-7 h-7 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
                <Building2 className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                PG Manager
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              High-performance property management cloud for PG & hostel owners, managers, and resident customers.
            </p>
          </div>

          <div>
            <span className="font-bold text-slate-900 dark:text-white block mb-2 text-xs uppercase tracking-wider">
              Application Roles
            </span>
            <ul className="space-y-1.5 text-[11px]">
              <li>
                <Link to="/login?role=owner" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition font-semibold">
                  1. Owner Portal Sign-In
                </Link>
              </li>
              <li>
                <Link to="/register?role=owner" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                  Register PG Property
                </Link>
              </li>
              <li className="pt-1">
                <Link to="/login?role=warden" className="hover:text-amber-600 dark:hover:text-amber-400 transition font-semibold">
                  2. Warden Desk Sign-In
                </Link>
              </li>
              <li>
                <Link to="/register?role=warden" className="hover:text-amber-600 dark:hover:text-amber-400 transition">
                  Register as Warden
                </Link>
              </li>
              <li className="pt-1">
                <Link to="/login?role=customer" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition font-semibold">
                  3. Customer Portal Sign-In
                </Link>
              </li>
              <li>
                <Link to="/register?role=customer" className="hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                  Customer Registration
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <span className="font-bold text-slate-900 dark:text-white block mb-2 text-xs uppercase tracking-wider">
              Core Modules
            </span>
            <ul className="space-y-1.5 text-[11px]">
              <li>Occupancy Bed Matrix</li>
              <li>Automated Rent Billing & Proration</li>
              <li>Razorpay Payment Webhooks</li>
              <li>Customer Maintenance Desk</li>
              <li>Broadcast Digital Noticeboard</li>
            </ul>
          </div>

          <div>
            <span className="font-bold text-slate-900 dark:text-white block mb-2 text-xs uppercase tracking-wider">
              System Health
            </span>
            <ul className="space-y-1.5 text-[11px]">
              <li className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                MongoDB Atlas Replica Live
              </li>
              <li className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Razorpay Webhook Active
              </li>
              <li className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                PWA Standalone Ready
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-4 sm:pt-6 border-t border-slate-200/50 dark:border-slate-800/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px]">
          <div>
            © 2026 PG Manager. Real-Time Hostel & PG Property Management Platform.
          </div>
          <div className="flex items-center gap-4">
            <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">Privacy Policy</span>
            <span>•</span>
            <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">Terms of Service</span>
            <span>•</span>
            <span className="hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer">Support Desk</span>
          </div>
        </div>
      </footer>

      {/* PWA Install Banner */}
      <PWAInstallPrompt />
    </div>
  );
}

export default WelcomePage;
