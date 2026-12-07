import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  CalendarCheck,
  UserX,
  UserCheck,
  Users,
  BedDouble,
  Building2,
  MapPin,
  Receipt,
  AlertCircle,
  PlusCircle,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  CreditCard,
  AlertTriangle,
  Search,
  LayoutGrid,
  ListFilter,
  Phone,
  Mail,
} from "lucide-react";
import api from "../../api/client";
import { formatCurrency } from "../../utils/currency";
import { formatDateTime } from "../../utils/date";
import { useAuth } from "../../context/AuthContext";

export function WardenDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const todayStr = new Date().toISOString().slice(0, 10);
  const [attSearch, setAttSearch] = useState("");
  const [attStatusFilter, setAttStatusFilter] = useState("all");
  const [selectedPropertyFilter, setSelectedPropertyFilter] = useState("all");
  const [viewMode, setViewMode] = useState("room_wise"); // "room_wise" | "table"
  const [markingUserId, setMarkingUserId] = useState(null);

  // Mark resident attendance with any status directly from dashboard
  const markAttendanceMutation = useMutation({
    mutationFn: async ({ userId, status }) => {
      return await api.post("/attendance/mark", {
        user_id: userId,
        date: todayStr,
        status,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-list"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      setMarkingUserId(null);
    },
  });

  // Mark all present mutation
  const markAllPresentMutation = useMutation({
    mutationFn: async () => {
      return await api.post("/attendance/mark-all", {
        date: todayStr,
        status: "present",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-list"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
    },
  });

  // Fetch Attendance Summary for today
  const { data: attendanceSummary, isLoading: isAttLoading } = useQuery({
    queryKey: ["attendance-summary", todayStr],
    queryFn: async () => {
      const res = await api.get(`/attendance/summary?date=${todayStr}`);
      return res.data;
    },
  });

  // Fetch today's attendance list to show absent residents
  const { data: attendanceList } = useQuery({
    queryKey: ["attendance-list", todayStr],
    queryFn: async () => {
      const res = await api.get(`/attendance?date=${todayStr}`);
      return res.data;
    },
  });

  // Fetch general dashboard statistics (occupancy, rent)
  const { data: stats, isLoading: isStatsLoading } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: async () => {
      const res = await api.get("/dashboard/summary");
      return res.data;
    },
  });

  // Fetch properties & room capacities
  const { data: properties, isLoading: isPropsLoading } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      return res.data;
    },
  });

  // Fetch active complaints / maintenance issues
  const { data: complaints, isLoading: isComplaintsLoading } = useQuery({
    queryKey: ["complaints"],
    queryFn: async () => {
      const res = await api.get("/complaints");
      return res.data;
    },
  });

  // Fetch recent customer payments
  const { data: recentPayments, isLoading: isPaymentsLoading } = useQuery({
    queryKey: ["recent-payments"],
    queryFn: async () => {
      const res = await api.get("/payments?limit=8");
      return res.data;
    },
  });

  const openComplaints = (complaints || []).filter(
    (c) => c.status === "open" || c.status === "assigned" || c.status === "in_progress"
  );

  const absentees = attendanceList?.filter((a) => a.status === "absent") || [];
  const unmarked = attendanceList?.filter((a) => a.status === "unmarked") || [];

  // Filter all customers by status, PG property, and search
  const filteredAttendance = (attendanceList || []).filter((r) => {
    if (
      selectedPropertyFilter !== "all" &&
      r.property_id !== selectedPropertyFilter &&
      r.property_name !== selectedPropertyFilter
    ) {
      return false;
    }
    if (attStatusFilter !== "all" && r.status !== attStatusFilter) {
      return false;
    }
    if (!attSearch) return true;
    const s = attSearch.toLowerCase();
    return (
      r.user_name?.toLowerCase().includes(s) ||
      r.room_no?.toLowerCase().includes(s) ||
      r.bed_label?.toLowerCase().includes(s) ||
      r.property_name?.toLowerCase().includes(s) ||
      r.user_phone?.toLowerCase().includes(s) ||
      r.user_email?.toLowerCase().includes(s)
    );
  });

  // Group residents by PG and Room Number
  const roomWiseResidents = React.useMemo(() => {
    const pgs = {};
    (filteredAttendance || []).forEach((res) => {
      const pgName = res.property_name || "PG Hostel";
      if (!pgs[pgName]) pgs[pgName] = {};
      const roomNo = res.room_no || "Unassigned";
      if (!pgs[pgName][roomNo]) pgs[pgName][roomNo] = [];
      pgs[pgName][roomNo].push(res);
    });
    return pgs;
  }, [filteredAttendance]);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 p-6 sm:p-8 text-white shadow-lg shadow-amber-500/20">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Warden Operations Desk
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Hello, {user?.name || "Warden"}
            </h1>
            <p className="text-amber-100 text-sm mt-1">
              Daily Attendance, Room & Bed Allocations, and Customer Rent Status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/warden/attendance"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-amber-700 font-bold text-xs shadow-md hover:bg-amber-50 transition"
            >
              <CalendarCheck className="w-4 h-4" />
              Take Attendance
            </Link>
            <Link
              to="/warden/onboard"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-700/60 backdrop-blur-md text-white font-bold text-xs hover:bg-amber-700/80 transition"
            >
              <PlusCircle className="w-4 h-4" />
              Onboard Customer
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Card 1: Today's Attendance Monitor */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Today's Attendance</span>
              <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CalendarCheck className="w-5 h-5" />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200/70 dark:border-slate-800 mb-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total</span>
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {attendanceSummary?.total_tenants ?? 0}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block">Present</span>
                <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                  {attendanceSummary?.present_count ?? 0}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block">Absent</span>
                <span className="text-lg font-extrabold text-rose-600 dark:text-rose-400">
                  {attendanceSummary?.absent_count ?? 0}
                </span>
              </div>
            </div>

            {attendanceSummary?.unmarked_count > 0 && (
              <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 font-semibold">
                <Clock className="w-3.5 h-3.5" />
                {attendanceSummary.unmarked_count} resident(s) not yet marked today
              </p>
            )}
          </div>

          <Link
            to="/warden/attendance"
            className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 transition"
          >
            <span>Open Attendance Sheet</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Card 2: Customer Rent Payments */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Rent Payment Status</span>
              <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Receipt className="w-5 h-5" />
              </span>
            </div>

            <div className="space-y-2 mb-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 text-xs">Collected This Month:</span>
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(stats?.rent_collected_paise || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 text-xs">Pending Dues:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">
                  {formatCurrency(stats?.rent_pending_paise || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 text-xs">Overdue Invoices:</span>
                <span className="font-extrabold text-rose-600 dark:text-rose-400">
                  {stats?.overdue_invoices_count || 0}
                </span>
              </div>
            </div>
          </div>

          <Link
            to="/warden/payments"
            className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 transition"
          >
            <span>Check Paid / Unpaid Residents</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Card 3: Customer Issues & Complaints */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Customer Issues & Tickets</span>
              <span className="p-2 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <MessageSquareWarning className="w-5 h-5" />
              </span>
            </div>

            <div className="space-y-2 mb-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 text-xs">Active Issues:</span>
                <span className={`font-extrabold ${openComplaints.length > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                  {openComplaints.length} Open
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 text-xs">Urgent Priority:</span>
                <span className="font-extrabold text-rose-600 dark:text-rose-400">
                  {openComplaints.filter((c) => c.priority === "urgent").length}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500 text-xs">Total Reported:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {complaints?.length || 0}
                </span>
              </div>
            </div>
          </div>

          <Link
            to="/warden/complaints"
            className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 transition"
          >
            <span>Inspect & Resolve Issues</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Card 4: Room & Bed Occupancy */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Room & Bed Capacity</span>
              <span className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <BedDouble className="w-5 h-5" />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200/70 dark:border-slate-800 mb-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Beds</span>
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {stats?.total_beds ?? 0}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-blue-600 block">Occupied</span>
                <span className="text-lg font-extrabold text-blue-600">
                  {stats?.occupied_beds ?? 0}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-emerald-600 block">Vacant</span>
                <span className="text-lg font-extrabold text-emerald-600">
                  {stats?.vacant_beds ?? 0}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Occupancy Rate: <strong className="text-slate-800 dark:text-slate-200">{stats?.occupancy_rate_percent || 0}%</strong>
            </p>
          </div>

          <Link
            to="/warden/rooms"
            className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition"
          >
            <span>Manage Rooms & Beds</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Properties & Room Capacities */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-amber-500" />
              Hostel Properties & Rooms ({properties?.length || 0})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configured hostels, total room allocations, and bed availability
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/warden/properties"
              className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
            >
              All Properties →
            </Link>
            <Link
              to="/warden/rooms"
              className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold text-xs hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition flex items-center gap-1.5"
            >
              <BedDouble className="w-3.5 h-3.5" />
              Rooms & Bed Grid →
            </Link>
          </div>
        </div>

        {properties?.length === 0 ? (
          <div className="py-8 text-center bg-slate-50 dark:bg-slate-850 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              No properties found.
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Properties and rooms created by the owner will automatically show here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {properties?.map((prop) => (
              <div
                key={prop.id}
                className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 flex flex-col justify-between hover:border-amber-500/40 transition"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {prop.name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {prop.city} · {prop.address}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                      Active
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 my-3">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Rooms</span>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {prop.total_rooms ?? 0}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-indigo-600 dark:text-indigo-400 block">Beds</span>
                      <span className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                        {prop.total_beds ?? 0}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block">Vacant</span>
                      <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                        {prop.vacant_beds ?? 0}
                      </span>
                    </div>
                  </div>

                  {/* Room-wise resident occupants preview */}
                  {(() => {
                    const propResidents = (attendanceList || []).filter(
                      (a) => a.property_id === prop.id || a.property_name === prop.name
                    );
                    if (propResidents.length === 0) return null;
                    return (
                      <div className="mb-3 p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40">
                        <div className="flex items-center justify-between text-[10px] font-bold text-indigo-800 dark:text-indigo-300 uppercase tracking-wider mb-1.5">
                          <span>Occupied Residents ({propResidents.length})</span>
                          <span>Room Wise</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {propResidents.map((res) => (
                            <span
                              key={res.user_id}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs"
                            >
                              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                Rm {res.room_no}:
                              </span>
                              <span className="font-bold">{res.user_name}</span>
                              <span className="text-[10px] text-slate-400">({res.bed_label})</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <Link
                  to="/warden/rooms"
                  className="w-full py-1.5 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-center text-slate-700 dark:text-slate-300 transition flex items-center justify-center gap-1.5"
                >
                  <BedDouble className="w-3.5 h-3.5 text-amber-500" />
                  View Rooms & Beds
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Customer Issues & Maintenance Requests */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquareWarning className="w-4 h-4 text-rose-500" />
              Active Customer Issues & Complaints ({openComplaints.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Maintenance and facility issues reported by residents needing attention
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/warden/complaints"
              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
            >
              <span>Manage & Resolve Tickets</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {isComplaintsLoading ? (
          <div className="py-8 text-center text-slate-400 text-xs">Loading customer issues...</div>
        ) : openComplaints.length === 0 ? (
          <div className="py-8 text-center bg-slate-50 dark:bg-slate-850 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              No open customer complaints or issues!
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              All resident maintenance tickets and complaints are currently resolved.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {openComplaints.slice(0, 6).map((c) => {
              const isUrgent = c.priority === "urgent";
              const isHigh = c.priority === "high";

              return (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 flex flex-col justify-between hover:border-rose-400/50 transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {c.category}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isUrgent
                              ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                              : isHigh
                              ? "bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/20"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                          }`}
                        >
                          {c.priority}
                        </span>

                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-500/10 text-blue-600 dark:text-blue-400">
                          {c.status}
                        </span>
                      </div>
                    </div>

                    <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-1">
                      {c.title}
                    </h4>

                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                      {c.description}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-[11px]">
                    <div className="text-slate-500">
                      <strong className="text-slate-800 dark:text-slate-200">
                        Room {c.room_no || "N/A"}
                      </strong>{" "}
                      · {c.tenant_name || "Resident"}
                    </div>

                    <Link
                      to="/warden/complaints"
                      className="font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-0.5"
                    >
                      Resolve →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Customer Payments Received Feed */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-500" />
              Recent Customer Payments (Live Feed)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live notifications of payments completed online via Razorpay or paid in cash/UPI
            </p>
          </div>

          <Link
            to="/warden/payments"
            className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            <span>View Full Payment Register</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isPaymentsLoading ? (
          <div className="py-8 text-center text-slate-400 text-xs">Loading payment transactions...</div>
        ) : !recentPayments || recentPayments.length === 0 ? (
          <div className="py-8 text-center bg-slate-50 dark:bg-slate-850 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            <Receipt className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              No recent payments recorded yet.
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              When residents pay online or payments are collected, they will show here immediately.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-850 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Customer / Room</th>
                  <th className="py-2.5 px-3">Billing Month</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Method</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Reference / Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentPayments.slice(0, 6).map((p) => {
                  const isOnline = p.method === "razorpay" || p.method === "online";
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/50 transition">
                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                        {p.created_at ? formatDateTime(p.created_at) : "-"}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{p.tenant_name}</div>
                        <div className="text-[11px] text-slate-400">
                          Room {p.room_no || "N/A"} · {p.property_name || "PG"}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-600 dark:text-slate-300">
                        {p.period_month || "-"}
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(p.amount)}
                      </td>
                      <td className="py-2.5 px-3">
                        {isOnline ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                            <CreditCard className="w-3 h-3" />
                            Razorpay Online
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                            {p.method}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 uppercase">
                          <CheckCircle2 className="w-3 h-3" />
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[10px] text-slate-400">
                        {p.razorpay_payment_id || p.razorpay_order_id || p.id?.slice(-8) || "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Customer Attendance Register & Daily Roll-Call */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-amber-500" />
              Customer Attendance Register ({attendanceList?.length || 0} Residents)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Roll-call for today ({todayStr}): View all customers and mark attendance type (Present, Absent, Leave, Late)
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => markAllPresentMutation.mutate()}
              disabled={markAllPresentMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{markAllPresentMutation.isPending ? "Marking..." : "Mark All Present"}</span>
            </button>

            <Link
              to="/warden/attendance"
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition"
            >
              Sheet View →
            </Link>
          </div>
        </div>

        {/* Toolbar: Search, PG Filter, Status Tabs & View Toggle */}
        <div className="flex flex-col gap-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search customers by name, room, PG, or phone..."
                value={attSearch}
                onChange={(e) => setAttSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* PG Filter & View Mode Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {/* PG / Hostel Filter */}
              {properties && properties.length > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-xs">
                  <Building2 className="w-3.5 h-3.5 text-amber-500" />
                  <select
                    value={selectedPropertyFilter}
                    onChange={(e) => setSelectedPropertyFilter(e.target.value)}
                    className="bg-transparent border-none text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer"
                  >
                    <option value="all" className="bg-white dark:bg-slate-900">
                      All PGs ({properties.length})
                    </option>
                    {properties.map((p) => (
                      <option key={p.id} value={p.name} className="bg-white dark:bg-slate-900">
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* View Toggle */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-[11px]">
                <button
                  type="button"
                  onClick={() => setViewMode("room_wise")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                    viewMode === "room_wise"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Room-Wise View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition cursor-pointer ${
                    viewMode === "table"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>Register Table</span>
                </button>
              </div>
            </div>
          </div>

          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-[11px]">
            {[
              { id: "all", label: "All", count: attendanceList?.length ?? 0 },
              { id: "present", label: "Present", count: attendanceSummary?.present_count ?? 0 },
              { id: "absent", label: "Absent", count: attendanceSummary?.absent_count ?? 0 },
              { id: "leave", label: "Leave", count: attendanceSummary?.leave_count ?? 0 },
              { id: "late", label: "Late", count: attendanceSummary?.late_count ?? 0 },
              { id: "unmarked", label: "Pending", count: attendanceSummary?.unmarked_count ?? 0 },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setAttStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                  attStatusFilter === tab.id
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] opacity-75">({tab.count})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Customer Attendance Display */}
        {!attendanceList || attendanceList.length === 0 ? (
          <div className="py-12 text-center bg-slate-50 dark:bg-slate-850 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
            <UserCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              No customers onboarded yet.
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              When residents are onboarded to properties and rooms, they will show here.
            </p>
          </div>
        ) : filteredAttendance.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
              No customers match this search or status filter.
            </p>
          </div>
        ) : viewMode === "room_wise" ? (
          /* ========================================================
             ROOM-WISE OCCUPANCY VIEW (PG & Room Wise Breakdown)
             ======================================================== */
          <div className="space-y-6">
            {Object.entries(roomWiseResidents).map(([pgName, roomsMap]) => {
              const totalPgResidents = Object.values(roomsMap).flat().length;
              return (
                <div
                  key={pgName}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-850/50 border border-slate-200/80 dark:border-slate-800 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                          {pgName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {Object.keys(roomsMap).length} Occupied Rooms · {totalPgResidents} Active Residents
                        </p>
                      </div>
                    </div>
                    <span className="self-start sm:self-auto px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                      🏢 {totalPgResidents} Residents Assigned
                    </span>
                  </div>

                  {/* Rooms Grid for this PG */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {Object.entries(roomsMap).map(([roomNo, residents]) => (
                      <div
                        key={roomNo}
                        className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs hover:border-amber-500/40 transition space-y-3"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-mono font-black text-sm">
                              Room {roomNo}
                            </div>
                            <span className="text-xs text-slate-500 font-medium">
                              {residents.length} {residents.length === 1 ? "Resident" : "Residents"}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 uppercase">
                            Occupied
                          </span>
                        </div>

                        {/* Residents in this Room */}
                        <div className="space-y-2.5">
                          {residents.map((r) => {
                            const isPresent = r.status === "present";
                            const isAbsent = r.status === "absent";
                            const isLeave = r.status === "leave";
                            const isLate = r.status === "late";
                            const isPendingMark = markingUserId === r.user_id;

                            return (
                              <div
                                key={r.user_id}
                                className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-850/80 border border-slate-200/60 dark:border-slate-800 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                                        {r.user_name}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold text-[10px]">
                                        {r.bed_label || "Bed"}
                                      </span>
                                    </div>
                                    {r.user_phone && (
                                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                        <Phone className="w-3 h-3 text-slate-400" />
                                        {r.user_phone}
                                      </p>
                                    )}
                                  </div>

                                  {/* Rent badge */}
                                  <div>
                                    {r.rent_status === "paid" ? (
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                        <CheckCircle2 className="w-3 h-3" />
                                        PAID
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                        DUE: {formatCurrency(r.rent_outstanding)}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Today's Status Badge & Self Check-in */}
                                <div className="flex items-center justify-between text-xs pt-1">
                                  <span className="text-[11px] text-slate-400 font-medium">Today:</span>
                                  <div className="flex items-center gap-1.5">
                                    {isPresent ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 uppercase">
                                        PRESENT
                                      </span>
                                    ) : isAbsent ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 uppercase">
                                        ABSENT
                                      </span>
                                    ) : isLeave ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 uppercase">
                                        LEAVE
                                      </span>
                                    ) : isLate ? (
                                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 uppercase">
                                        LATE
                                      </span>
                                    ) : (
                                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                        NOT MARKED
                                      </span>
                                    )}
                                    {r.is_self_checkin && (
                                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                        📱 Self
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* 1-Click Attendance Buttons */}
                                <div className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-200/50 dark:border-slate-800">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMarkingUserId(r.user_id);
                                      markAttendanceMutation.mutate({ userId: r.user_id, status: "present" });
                                    }}
                                    disabled={isPendingMark}
                                    className={`py-1 rounded text-[10px] font-bold transition cursor-pointer flex items-center justify-center gap-0.5 ${
                                      isPresent
                                        ? "bg-emerald-600 text-white"
                                        : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                    }`}
                                  >
                                    Present
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMarkingUserId(r.user_id);
                                      markAttendanceMutation.mutate({ userId: r.user_id, status: "absent" });
                                    }}
                                    disabled={isPendingMark}
                                    className={`py-1 rounded text-[10px] font-bold transition cursor-pointer flex items-center justify-center gap-0.5 ${
                                      isAbsent
                                        ? "bg-rose-600 text-white"
                                        : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white"
                                    }`}
                                  >
                                    Absent
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMarkingUserId(r.user_id);
                                      markAttendanceMutation.mutate({ userId: r.user_id, status: "leave" });
                                    }}
                                    disabled={isPendingMark}
                                    className={`py-1 rounded text-[10px] font-semibold transition cursor-pointer flex items-center justify-center ${
                                      isLeave
                                        ? "bg-amber-600 text-white"
                                        : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-600 hover:text-white"
                                    }`}
                                  >
                                    Leave
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMarkingUserId(r.user_id);
                                      markAttendanceMutation.mutate({ userId: r.user_id, status: "late" });
                                    }}
                                    disabled={isPendingMark}
                                    className={`py-1 rounded text-[10px] font-semibold transition cursor-pointer flex items-center justify-center ${
                                      isLate
                                        ? "bg-purple-600 text-white"
                                        : "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-600 hover:text-white"
                                    }`}
                                  >
                                    Late
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ========================================================
             TABLE VIEW (Full Register with PG Name & Room)
             ======================================================== */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-850 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Hostel & Room</th>
                  <th className="py-2.5 px-3">Customer Name</th>
                  <th className="py-2.5 px-3">Rent Status</th>
                  <th className="py-2.5 px-3 text-center">Today's Status</th>
                  <th className="py-2.5 px-3 text-center">Mark Attendance Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAttendance.map((r) => {
                  const isPresent = r.status === "present";
                  const isAbsent = r.status === "absent";
                  const isLeave = r.status === "leave";
                  const isLate = r.status === "late";
                  const isPendingMark = markingUserId === r.user_id;

                  return (
                    <tr
                      key={r.user_id}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-850/50 transition"
                    >
                      {/* Hostel, Room & Bed */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            Room {r.room_no || "N/A"}
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-[10px]">
                            {r.bed_label || "Bed"}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-amber-500" />
                          {r.property_name || "PG Hostel"}
                        </div>
                      </td>

                      {/* Customer Name & Phone */}
                      <td className="py-2.5 px-3">
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {r.user_name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {r.user_phone || r.user_email || "-"}
                        </div>
                      </td>

                      {/* Rent Status */}
                      <td className="py-2.5 px-3">
                        {r.rent_status === "paid" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" />
                            PAID
                          </span>
                        ) : r.rent_status === "pending" || r.rent_status === "partial" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <Clock className="w-3 h-3" />
                            DUE: {formatCurrency(r.rent_outstanding)}
                          </span>
                        ) : r.rent_status === "overdue" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            <AlertCircle className="w-3 h-3" />
                            OVERDUE
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">No Bill</span>
                        )}
                      </td>

                      {/* Current Status */}
                      <td className="py-2.5 px-3 text-center">
                        {isPresent ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 uppercase">
                            <CheckCircle2 className="w-3 h-3" />
                            PRESENT
                          </span>
                        ) : isAbsent ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 uppercase">
                            <XCircle className="w-3 h-3" />
                            ABSENT
                          </span>
                        ) : isLeave ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase">
                            ON LEAVE
                          </span>
                        ) : isLate ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 uppercase">
                            LATE
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-850 text-slate-500 border border-slate-200 dark:border-slate-800">
                            NOT MARKED
                          </span>
                        )}

                        {r.is_self_checkin && (
                          <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                            📱 Self Check-In
                          </span>
                        )}
                      </td>

                      {/* Mark Attendance Type (Buttons) */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-center gap-1">
                          {/* Present */}
                          <button
                            type="button"
                            onClick={() => {
                              setMarkingUserId(r.user_id);
                              markAttendanceMutation.mutate({ userId: r.user_id, status: "present" });
                            }}
                            disabled={isPendingMark}
                            title="Mark as Present"
                            className={`px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer flex items-center gap-0.5 ${
                              isPresent
                                ? "bg-emerald-600 text-white shadow-xs"
                                : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-600 hover:text-white"
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Present</span>
                          </button>

                          {/* Absent */}
                          <button
                            type="button"
                            onClick={() => {
                              setMarkingUserId(r.user_id);
                              markAttendanceMutation.mutate({ userId: r.user_id, status: "absent" });
                            }}
                            disabled={isPendingMark}
                            title="Mark as Absent"
                            className={`px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer flex items-center gap-0.5 ${
                              isAbsent
                                ? "bg-rose-600 text-white shadow-xs"
                                : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-600 hover:text-white"
                            }`}
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Absent</span>
                          </button>

                          {/* Leave */}
                          <button
                            type="button"
                            onClick={() => {
                              setMarkingUserId(r.user_id);
                              markAttendanceMutation.mutate({ userId: r.user_id, status: "leave" });
                            }}
                            disabled={isPendingMark}
                            title="Mark as On Leave"
                            className={`px-2 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                              isLeave
                                ? "bg-amber-600 text-white shadow-xs"
                                : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-600 hover:text-white"
                            }`}
                          >
                            <span>Leave</span>
                          </button>

                          {/* Late */}
                          <button
                            type="button"
                            onClick={() => {
                              setMarkingUserId(r.user_id);
                              markAttendanceMutation.mutate({ userId: r.user_id, status: "late" });
                            }}
                            disabled={isPendingMark}
                            title="Mark as Late Return"
                            className={`px-2 py-1 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                              isLate
                                ? "bg-purple-600 text-white shadow-xs"
                                : "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-600 hover:text-white"
                            }`}
                          >
                            <span>Late</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
