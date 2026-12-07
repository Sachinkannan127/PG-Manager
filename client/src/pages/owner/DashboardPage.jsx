import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  IndianRupee,
  Users,
  AlertCircle,
  MessageSquareWarning,
  BedDouble,
  Building2,
  TrendingUp,
  Receipt,
  UserPlus,
  Bell,
  ArrowRight,
  CheckCircle2,
  Clock,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import api from "../../api/client";
import { formatCurrency, paiseToRupees } from "../../utils/currency";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";
import { useAuth } from "../../context/AuthContext";

export function DashboardPage() {
  const { user } = useAuth();

  const { data: summary, isLoading: isSummaryLoading } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: async () => {
      const res = await api.get("/dashboard/summary");
      return res.data;
    },
  });

  const { data: trendData, isLoading: isTrendLoading } = useQuery({
    queryKey: ["dashboard-trend"],
    queryFn: async () => {
      const res = await api.get("/dashboard/collection-trend");
      return res.data?.trends || [];
    },
  });

  if (isSummaryLoading || isTrendLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-slate-200 rounded-lg w-1/4 animate-pulse"></div>
        <CardSkeleton count={4} />
      </div>
    );
  }

  // Format Recharts data (convert paise to rupees for clean y-axis)
  const chartData = (trendData || []).map((t) => ({
    name: t.month_name,
    Collected: paiseToRupees(t.collected_paise),
    Pending: paiseToRupees(t.pending_paise),
  }));

  const collectionPercent = summary?.collection_rate_percent || 0;
  const occupiedBeds = summary?.occupied_beds || 0;
  const totalBeds = summary?.total_beds || 0;
  const vacantBeds = summary?.vacant_beds || 0;

  return (
    <div className="space-y-6">
      {/* HUMAN-CRAFTED HEADER BAR */}
      <div className="bg-white/90 backdrop-blur-xs rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Property Management</span>
            <span>•</span>
            <span className="text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              Live Operations
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Welcome back, {user?.name || "Owner"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Here is the current status of your properties, occupancy, and rent collections.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/owner/notices"
            className="px-4 py-2.5 bg-white/90 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl border border-slate-300 transition flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <Bell className="w-4 h-4 text-slate-500" />
            <span>Post Notice</span>
          </Link>
          <Link
            to="/owner/onboard"
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Onboard Tenant</span>
          </Link>
        </div>
      </div>

      {/* METRIC KPI CARDS (Translucent with Subtle Hover Lift) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* KPI 1: Rent Collected */}
        <div className="bg-white/90 backdrop-blur-xs rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between hover:-translate-y-1 hover:shadow-md transition-all duration-200">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
              <span>Rent Collected</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-slate-900">
                {formatCurrency(summary?.rent_collected_paise)}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                <span className="font-semibold text-emerald-600">{collectionPercent}%</span> of{" "}
                {formatCurrency(summary?.total_billed_paise)} billed
              </p>
            </div>
          </div>
          <div className="mt-4 w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-emerald-500 h-1.5 rounded-full"
              style={{ width: `${Math.min(collectionPercent, 100)}%` }}
            />
          </div>
        </div>

        {/* KPI 2: Pending Rent */}
        <div className="bg-white/90 backdrop-blur-xs rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between hover:-translate-y-1 hover:shadow-md transition-all duration-200">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
              <span>Pending Rent</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-slate-900">
                {formatCurrency(summary?.rent_pending_paise)}
              </h3>
              <div className="flex items-center gap-1.5 mt-1 text-xs">
                <span className="font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                  {summary?.overdue_invoices_count || 0} overdue
                </span>
                <span className="text-slate-500">requiring follow-up</span>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-2 border-t border-slate-100">
            <Link to="/owner/invoices" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
              <span>View unpaid invoices</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* KPI 3: Occupancy */}
        <div className="bg-white/90 backdrop-blur-xs rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between hover:-translate-y-1 hover:shadow-md transition-all duration-200">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
              <span>Bed Occupancy</span>
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <BedDouble className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-slate-900">
                {occupiedBeds} <span className="text-sm font-normal text-slate-500">/ {totalBeds} Beds</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                <span className="font-semibold text-emerald-600">{vacantBeds} vacant</span> beds available
              </p>
            </div>
          </div>
          <div className="mt-4 pt-2 border-t border-slate-100">
            <Link to="/owner/rooms" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
              <span>Check room bed grid</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* KPI 4: Complaints */}
        <div className="bg-white/90 backdrop-blur-xs rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between hover:-translate-y-1 hover:shadow-md transition-all duration-200">
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
              <span>Open Complaints</span>
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <MessageSquareWarning className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <h3 className="text-2xl font-bold text-slate-900">
                {summary?.open_complaints_count || 0}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Maintenance requests awaiting resolution
              </p>
            </div>
          </div>
          <div className="mt-4 pt-2 border-t border-slate-100">
            <Link to="/owner/complaints" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
              <span>View customer complaints</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>

      {/* 6-MONTH REVENUE CHART */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-600" />
              <span>Rent Collection History (Past 6 Months)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Monthly comparison of rent collected vs pending dues
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-3 h-3 rounded-xs bg-emerald-500"></span>
              Collected
            </span>
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-3 h-3 rounded-xs bg-amber-400"></span>
              Pending Dues
            </span>
          </div>
        </div>

        <div className="h-64 mt-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} tickLine={false} />
              <YAxis
                tick={{ fontSize: 12, fill: "#64748b" }}
                tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, ""]}
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="Collected" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
              <Bar dataKey="Pending" fill="#fbbf24" radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* PRACTICAL QUICK SHORTCUTS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Link
          to="/owner/rooms"
          className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-sm transition flex items-start gap-4 group"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <BedDouble className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition">
              Room & Bed Availability
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              View color-coded vacant, occupied, and maintenance beds floor by floor.
            </p>
          </div>
        </Link>

        <Link
          to="/owner/invoices"
          className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-sm transition flex items-start gap-4 group"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition">
              Invoices & PDF Receipts
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Record manual cash or UPI rent payments and generate downloadable PDF receipts.
            </p>
          </div>
        </Link>

        <Link
          to="/owner/complaints"
          className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-indigo-400 hover:shadow-sm transition flex items-start gap-4 group"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <MessageSquareWarning className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition">
              Customer Complaints & Service
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Review and resolve maintenance, room, and service requests reported by customers.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
