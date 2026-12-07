import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Building2,
  BedDouble,
  CalendarCheck,
  Users,
  UserPlus,
  Receipt,
  MessageSquareWarning,
  Bell,
  LogOut,
  Menu,
  X,
  PlusCircle,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Modal } from "../common/Modal";
import { MovingBackground } from "../common/MovingBackground";
import { ThemeToggle } from "../common/ThemeToggle";
import { PWAInstallPrompt } from "../common/PWAInstallPrompt";
import api from "../../api/client";

export function OwnerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem("sidebar_collapsed") === "true";
  });

  // Invite Customer Modal state
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerForm, setCustomerForm] = useState({ name: "", email: "", phone: "", emergency_contact: "" });
  const [inviteResult, setInviteResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar_collapsed", String(next));
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navItems = [
    { to: "/owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/owner/properties", label: "Properties", icon: Building2 },
    { to: "/owner/rooms", label: "Rooms & Beds", icon: BedDouble },
    { to: "/owner/attendance", label: "Attendance", icon: CalendarCheck },
    { to: "/owner/tenants", label: "Customers", icon: Users },
    { to: "/owner/onboard", label: "Onboard Customer", icon: UserPlus },
    { to: "/owner/invoices", label: "Invoices", icon: Receipt },
    { to: "/owner/complaints", label: "Complaints", icon: MessageSquareWarning },
    { to: "/owner/notices", label: "Notices", icon: Bell },
  ];

  // Mobile Bottom Navigation Primary Items
  const mobileNavItems = [
    { to: "/owner/dashboard", label: "Home", icon: LayoutDashboard },
    { to: "/owner/properties", label: "Properties", icon: Building2 },
    { to: "/owner/rooms", label: "Rooms", icon: BedDouble },
    { to: "/owner/tenants", label: "Customers", icon: Users },
  ];

  const handleInviteCustomer = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg("");
    try {
      const res = await api.post("/auth/invite-customer", customerForm);
      setInviteResult(res.data);
      setCustomerForm({ name: "", email: "", phone: "", emergency_contact: "" });
    } catch (err) {
      setErrorMsg(err.response?.data?.error || "Failed to invite customer");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Create Warden Modal state
  const [wardenModalOpen, setWardenModalOpen] = useState(false);
  const [wardenForm, setWardenForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [wardenResult, setWardenResult] = useState(null);
  const [isWardenSubmitting, setIsWardenSubmitting] = useState(false);
  const [wardenError, setWardenError] = useState("");

  const handleCreateWarden = async (e) => {
    e.preventDefault();
    setIsWardenSubmitting(true);
    setWardenError("");
    try {
      const res = await api.post("/auth/create-warden", wardenForm);
      setWardenResult(res.data);
      setWardenForm({ name: "", email: "", phone: "", password: "" });
    } catch (err) {
      setWardenError(err.response?.data?.error || "Failed to create warden account");
    } finally {
      setIsWardenSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50/70 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 selection:bg-indigo-600 selection:text-white relative">
      {/* Dynamic Moving Background spanning the entire window including the transparent sidebar */}
      <MovingBackground />

      {/* Desktop Sidebar (Scrolling Type, Transparent Glassmorphic) */}
      <aside
        className={`hidden lg:flex flex-col ${
          isCollapsed ? "w-20" : "w-64"
        } h-screen bg-white/40 dark:bg-slate-950/40 backdrop-blur-xl text-slate-700 dark:text-slate-300 border-r border-slate-200/60 dark:border-slate-800/60 shadow-lg shadow-slate-900/5 dark:shadow-slate-950/40 z-30 transition-all duration-300 ease-in-out shrink-0 select-none overflow-hidden justify-between`}
      >
        {/* Sidebar Header (Pinned at Top) */}
        <div
          className={`shrink-0 p-4 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center ${
            isCollapsed ? "justify-center flex-col gap-2.5" : "justify-between"
          }`}
        >
          <Link to="/owner/dashboard" className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/30 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            {!isCollapsed && (
              <div className="overflow-hidden">
                <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white block truncate">
                  PG Manager
                </span>
                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 block -mt-0.5 truncate">
                  1. Owner Portal
                </span>
              </div>
            )}
          </Link>

          <button
            onClick={toggleSidebar}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-xl hover:bg-slate-200/50 dark:hover:bg-slate-800/50 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
          >
            {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Sidebar Nav Items (Scrollable when collapsed or lots of items) */}
        <nav className="flex-1 min-h-0 overflow-y-auto sidebar-scroll p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition duration-150 group relative ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-900/60 hover:text-slate-900 dark:hover:text-white"
                  } ${isCollapsed ? "justify-center" : ""}`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer User Area */}
        <div className="shrink-0 p-3 border-t border-slate-200/60 dark:border-slate-800/60 bg-white/30 dark:bg-slate-950/30">
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                title={user?.name}
                className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs"
              >
                {user?.name?.charAt(0) || "O"}
              </div>
              <button
                onClick={handleLogout}
                title="Logout"
                className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50/50 dark:hover:bg-rose-950/30 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                  {user?.name?.charAt(0) || "O"}
                </div>
                <div className="text-left overflow-hidden">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.name}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 capitalize">Property Owner</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                title="Logout"
                className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50/50 dark:hover:bg-rose-950/30 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer (Full Menu) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur-2xl text-slate-700 dark:text-slate-300 p-6 z-10 border-r border-slate-200/60 dark:border-slate-800/60 shadow-2xl safe-top safe-bottom">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200/60 dark:border-slate-800/60 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-white text-base block">PG Manager</span>
                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold block">Owner Console</span>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 overflow-y-auto sidebar-scroll space-y-1.5 my-4 pr-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                        isActive
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white"
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="pt-4 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-900 dark:text-white font-bold truncate max-w-[120px]">{user?.name}</span>
                <ThemeToggle variant="icon" />
              </div>
              <button onClick={handleLogout} className="text-rose-500 hover:text-rose-600 flex items-center gap-1 text-xs font-bold">
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area (Independent scroll, sidebar remains locked) */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto relative bg-transparent mobile-scroll">
        {/* Top Header (Perfect Fit) */}
        <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/60 dark:border-slate-800/60 px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between sticky top-0 z-20 shadow-xs shrink-0 safe-top">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer shrink-0"
              title="Open Navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate max-w-[170px] sm:max-w-none">
                PG / Hostel Management
              </h1>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden xs:block -mt-0.5">
                Property Operations & Billings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle
              variant="icon"
              className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center p-0 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-xs shrink-0 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => {
                setWardenForm({ name: "", email: "", phone: "", password: "" });
                setWardenResult(null);
                setWardenError("");
                setWardenModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-3 sm:px-3.5 bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Add Warden</span>
              <span className="sm:hidden text-xs">Warden</span>
            </button>
            <Link
              to="/owner/onboard"
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-3 sm:px-4 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Onboard Customer</span>
              <span className="sm:hidden text-xs">Onboard</span>
            </Link>
          </div>
        </header>

        {/* Page Content with bottom padding to ensure mobile bottom nav never blocks content */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 pb-24 lg:pb-8 max-w-7xl mx-auto w-full relative z-10">
          <Outlet />
        </main>
      </div>

      {/* PWA Mobile Bottom Navigation Bar (Visible on mobile/tablet, hidden on desktop) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 px-2 py-1.5 flex items-center justify-around z-30 shadow-2xl safe-bottom">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition cursor-pointer ${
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

        {/* More / Menu Drawer Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition cursor-pointer ${
            mobileMenuOpen
              ? "text-indigo-600 dark:text-indigo-400 font-bold"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium"
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span className="text-[10px]">More</span>
        </button>
      </nav>

      {/* PWA Install Banner */}
      <PWAInstallPrompt />

      {/* Invite Customer Modal */}
      <Modal isOpen={customerModalOpen} onClose={() => setCustomerModalOpen(false)} title="Invite / Recreate Customer Account">
        {inviteResult ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-800 dark:text-emerald-300">
              <p className="font-bold text-sm">Customer account credentials generated successfully!</p>
              <p className="text-xs mt-1">Please copy and share this temporary password with the customer:</p>
              <div className="mt-3 p-3 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl font-mono text-base font-bold text-emerald-900 dark:text-emerald-200 select-all">
                {inviteResult.temporary_password}
              </div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-2">
                The customer will be required to change their password upon first login.
              </p>
            </div>
            <button
              onClick={() => setCustomerModalOpen(false)}
              className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold rounded-xl hover:bg-slate-800 dark:hover:bg-white cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleInviteCustomer} className="space-y-4">
            {errorMsg && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-xl">
                {errorMsg}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={customerForm.name}
                onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
                placeholder="e.g. Amit Patel"
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={customerForm.email}
                onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
                placeholder="customer@example.com"
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={customerForm.phone}
                onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                placeholder="+919876543210"
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? "Generating Credentials..." : "Generate Invite & Temporary Password"}
            </button>
          </form>
        )}
      </Modal>

      {/* Create Warden Account Modal */}
      <Modal isOpen={wardenModalOpen} onClose={() => setWardenModalOpen(false)} title="Create New Warden Account">
        {wardenResult ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-800 dark:text-emerald-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Warden Account Created Successfully!
              </div>
              <p className="text-xs">
                Warden: <span className="font-semibold">{wardenResult.name}</span> ({wardenResult.email})
              </p>
              <div className="mt-2 pt-2 border-t border-emerald-200 dark:border-emerald-800">
                <span className="text-xs font-semibold block text-emerald-800 dark:text-emerald-300">
                  Login Password:
                </span>
                <div className="mt-1 p-2.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl font-mono text-base font-bold text-emerald-900 dark:text-emerald-200 select-all">
                  {wardenResult.password}
                </div>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  Share these credentials with your warden. They can sign in on the Warden Portal at <span className="font-mono">/login?role=warden</span>.
                </p>
              </div>
            </div>
            <button
              onClick={() => setWardenModalOpen(false)}
              className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold rounded-xl hover:bg-slate-800 dark:hover:bg-white cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreateWarden} className="space-y-4">
            {wardenError && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs rounded-xl">
                {wardenError}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Warden Full Name
              </label>
              <input
                type="text"
                required
                value={wardenForm.name}
                onChange={(e) => setWardenForm({ ...wardenForm, name: e.target.value })}
                placeholder="e.g. Suresh Kumar"
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Warden Email Address
              </label>
              <input
                type="email"
                required
                value={wardenForm.email}
                onChange={(e) => setWardenForm({ ...wardenForm, email: e.target.value })}
                placeholder="warden@yourproperty.com"
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={wardenForm.phone}
                onChange={(e) => setWardenForm({ ...wardenForm, phone: e.target.value })}
                placeholder="+919876543210"
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Initial Password (Optional - leave blank to auto-generate)
              </label>
              <input
                type="password"
                minLength={6}
                value={wardenForm.password}
                onChange={(e) => setWardenForm({ ...wardenForm, password: e.target.value })}
                placeholder="Leave blank to auto-generate temporary password"
                className="w-full px-3.5 py-2.5 border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl text-xs focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
            <button
              type="submit"
              disabled={isWardenSubmitting}
              className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer"
            >
              {isWardenSubmitting ? "Creating Warden Account..." : "Create Warden Account"}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
