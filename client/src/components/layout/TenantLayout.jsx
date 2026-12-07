import React from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Home,
  Receipt,
  MessageSquareWarning,
  Bell,
  User,
  LogOut,
  Building2,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useClerkConfig } from "../auth/ClerkProviderWrapper";
import { MovingBackground } from "../common/MovingBackground";
import { ThemeToggle } from "../common/ThemeToggle";
import { PWAInstallPrompt } from "../common/PWAInstallPrompt";

export function TenantLayout() {
  const { user, logout } = useAuth();
  const { clerkSignOut } = useClerkConfig();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await clerkSignOut();
    logout();
    navigate("/login");
  };

  const navItems = [
    { to: "/customer/home", label: "Home", icon: Home },
    { to: "/customer/invoices", label: "Invoices", icon: Receipt },
    { to: "/customer/complaints", label: "Complaints", icon: MessageSquareWarning },
    { to: "/customer/notices", label: "Notices", icon: Bell },
    { to: "/customer/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950/70 flex flex-col pb-24 md:pb-0 text-slate-900 dark:text-slate-100 selection:bg-indigo-600 selection:text-white relative overflow-x-hidden transition-colors">
      {/* Dynamic Moving Background (Orbs, Grid Drift & Rising Particles) */}
      <MovingBackground />

      {/* Top Header (Perfect Fit) */}
      <header className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 px-3.5 md:px-8 h-14 sm:h-16 flex items-center justify-between sticky top-0 z-20 shadow-xs safe-top">
        <Link to="/customer/home" className="flex items-center gap-2 sm:gap-2.5 shrink-0 select-none">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs shrink-0">
            <Building2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 dark:text-white text-sm sm:text-base tracking-tight block whitespace-nowrap">
              PG Manager
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium block -mt-0.5 whitespace-nowrap">
              Customer Portal (Role 2)
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 dark:bg-slate-950/80 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-800/80">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    isActive
                      ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-900/50"
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* User Info & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <ThemeToggle
            variant="icon"
            className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center p-0 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-xs shrink-0 cursor-pointer"
          />

          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[130px]">{user?.name || "Customer"}</span>
            <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">2. Customer</span>
          </div>

          <button
            onClick={handleLogout}
            title="Log Out"
            className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Pane */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8 relative z-10 mobile-scroll">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation Bar (PWA Optimized with Safe Area) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 px-2 py-1.5 flex items-center justify-around z-30 shadow-2xl safe-bottom">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-1 px-2.5 rounded-xl transition cursor-pointer ${
                  isActive
                    ? "text-indigo-600 dark:text-indigo-400 font-bold"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* PWA Install Banner */}
      <PWAInstallPrompt />
    </div>
  );
}

// Alias for Customer Portal
export const CustomerLayout = TenantLayout;
export default TenantLayout;
