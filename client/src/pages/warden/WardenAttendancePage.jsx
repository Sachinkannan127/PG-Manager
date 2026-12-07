import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  Building2,
  UserCheck,
  UserX,
  AlertCircle,
  Calendar,
  Sparkles,
  Receipt,
  ChevronLeft,
  ChevronRight,
  Eye,
} from "lucide-react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { formatCurrency } from "../../utils/currency";

export function WardenAttendancePage({ readOnly = false }) {
  const { isOwner } = useAuth();
  const isReadOnly = readOnly || isOwner;
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [markingUserId, setMarkingUserId] = useState(null);
  const [selectedUserIds, setSelectedUserIds] = useState([]);

  // Fetch properties for filter
  const { data: properties } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      return res.data;
    },
  });

  // Fetch attendance list
  const { data: records, isLoading } = useQuery({
    queryKey: ["attendance-records", selectedDate, selectedPropertyId, statusFilter],
    queryFn: async () => {
      let url = `/attendance?date=${selectedDate}`;
      if (selectedPropertyId) url += `&property_id=${selectedPropertyId}`;
      if (statusFilter && statusFilter !== "all") url += `&status=${statusFilter}`;
      const res = await api.get(url);
      return res.data;
    },
  });

  // Fetch summary
  const { data: summary } = useQuery({
    queryKey: ["attendance-summary", selectedDate, selectedPropertyId],
    queryFn: async () => {
      let url = `/attendance/summary?date=${selectedDate}`;
      if (selectedPropertyId) url += `&property_id=${selectedPropertyId}`;
      const res = await api.get(url);
      return res.data;
    },
  });

  // Mark single attendance mutation
  const markMutation = useMutation({
    mutationFn: async ({ userId, status, remarks }) => {
      return await api.post("/attendance/mark", {
        user_id: userId,
        date: selectedDate,
        status,
        remarks,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-list"] });
      setMarkingUserId(null);
    },
  });

  // Bulk mark all present
  const bulkMarkMutation = useMutation({
    mutationFn: async (status = "present") => {
      return await api.post("/attendance/mark-all", {
        date: selectedDate,
        status,
        property_id: selectedPropertyId || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-list"] });
      setSelectedUserIds([]);
    },
  });

  // Bulk mark selected users mutation
  const markSelectedMutation = useMutation({
    mutationFn: async ({ userIds, status = "present" }) => {
      return await api.post("/attendance/mark-all", {
        date: selectedDate,
        status,
        property_id: selectedPropertyId || undefined,
        user_ids: userIds,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-list"] });
      setSelectedUserIds([]);
    },
  });

  const handleMark = (userId, status) => {
    if (isReadOnly) return;
    setMarkingUserId(userId);
    markMutation.mutate({ userId, status });
  };

  const toggleSelectUser = (uid) => {
    if (isReadOnly) return;
    setSelectedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const changeDateBy = (days) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + days);
    setSelectedDate(d.toISOString().slice(0, 10));
    setSelectedUserIds([]);
  };

  const filteredRecords = (records || []).filter((r) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.user_name?.toLowerCase().includes(s) ||
      r.room_no?.toLowerCase().includes(s) ||
      r.bed_label?.toLowerCase().includes(s) ||
      r.user_phone?.toLowerCase().includes(s)
    );
  });

  const handleSelectAll = () => {
    if (selectedUserIds.length === filteredRecords.length) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(filteredRecords.map((r) => r.user_id));
    }
  };

  const handleSelectUnmarked = () => {
    const unmarked = filteredRecords.filter((r) => r.status === "unmarked").map((r) => r.user_id);
    setSelectedUserIds(unmarked);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarCheck className="w-6 h-6 text-amber-500" />
              Resident Attendance & Presence Monitoring
            </h1>
            {isReadOnly && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <Eye className="w-3 h-3 text-indigo-500" />
                View Only
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isReadOnly
              ? "View daily customer presence, absent residents, and monthly rent status (managed by Warden)."
              : "Track daily customer presence, check absent residents, and monitor monthly rent status in one place."}
          </p>
        </div>

        {/* Date Selector with Next / Prev */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs self-start sm:self-auto">
          <button
            onClick={() => changeDateBy(-1)}
            title="Previous Day"
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-2 py-1 text-xs font-bold text-slate-800 dark:text-slate-200 bg-transparent border-0 focus:outline-hidden"
          />

          <button
            onClick={() => changeDateBy(1)}
            title="Next Day"
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => setSelectedDate(new Date().toISOString().slice(0, 10))}
            className="text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition"
          >
            Today
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Active</span>
          <span className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 block">
            {summary?.total_tenants ?? 0}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block">Present</span>
          <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
            {summary?.present_count ?? 0}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block">Absent</span>
          <span className="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-0.5 block">
            {summary?.absent_count ?? 0}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block">On Leave</span>
          <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5 block">
            {summary?.leave_count ?? 0}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-500/20 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400 block">Late Return</span>
          <span className="text-xl font-extrabold text-purple-600 dark:text-purple-400 mt-0.5 block">
            {summary?.late_count ?? 0}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Pending Check</span>
          <span className="text-xl font-extrabold text-slate-700 dark:text-slate-300 mt-0.5 block">
            {summary?.unmarked_count ?? 0}
          </span>
        </div>
      </div>

      {/* Control Toolbar */}
      <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by resident, room no, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500 text-slate-800 dark:text-slate-200"
          />
        </div>

        {/* Filters & Bulk Mark */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter Buttons */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-[11px]">
            {["all", "present", "absent", "leave", "late", "unmarked"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg font-bold capitalize transition ${
                  statusFilter === st
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Quick Select Unmarked Button (Warden only) */}
          {!isReadOnly && summary?.unmarked_count > 0 && (
            <button
              type="button"
              onClick={handleSelectUnmarked}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs transition cursor-pointer"
            >
              <span>Select Unmarked ({summary.unmarked_count})</span>
            </button>
          )}

          {/* Quick Mark All Present Button (Warden only) */}
          {!isReadOnly && (
            <button
              onClick={() => bulkMarkMutation.mutate("present")}
              disabled={bulkMarkMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark All Present</span>
            </button>
          )}
        </div>
      </div>

      {/* Batch Selection Action Bar (Warden only) */}
      {!isReadOnly && selectedUserIds.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-amber-500 text-white font-extrabold text-xs flex items-center justify-center">
              {selectedUserIds.length}
            </span>
            <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
              Customer(s) selected for attendance taking
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => markSelectedMutation.mutate({ userIds: selectedUserIds, status: "present" })}
              disabled={markSelectedMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark ({selectedUserIds.length}) as Present</span>
            </button>

            <button
              type="button"
              onClick={() => markSelectedMutation.mutate({ userIds: selectedUserIds, status: "absent" })}
              disabled={markSelectedMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Mark ({selectedUserIds.length}) as Absent</span>
            </button>

            <button
              type="button"
              onClick={() => markSelectedMutation.mutate({ userIds: selectedUserIds, status: "late" })}
              disabled={markSelectedMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
            >
              <span>Mark ({selectedUserIds.length}) as Late</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedUserIds([])}
              className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-300 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Attendance Resident Table */}
      <div className="overflow-hidden rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
        {isLoading ? (
          <div className="py-16 text-center text-slate-400 text-xs">Loading resident attendance records...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="py-16 text-center">
            <UserCheck className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No residents match this criteria</p>
            <p className="text-xs text-slate-400 mt-1">Make sure you have active onboarded customers in this property.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-850 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  {!isReadOnly && (
                    <th className="py-3 px-3 text-center w-10">
                      <input
                        type="checkbox"
                        checked={
                          filteredRecords.length > 0 &&
                          selectedUserIds.length === filteredRecords.length
                        }
                        onChange={handleSelectAll}
                        title="Select / Deselect All"
                        className="rounded accent-amber-600 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4">Room & Bed</th>
                  <th className="py-3 px-4">Resident</th>
                  <th className="py-3 px-4">Rent Status</th>
                  <th className="py-3 px-4 text-center">Current Presence</th>
                  {!isReadOnly && <th className="py-3 px-4 text-center">Take Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRecords.map((r) => {
                  const isPresent = r.status === "present";
                  const isAbsent = r.status === "absent";
                  const isLeave = r.status === "leave";
                  const isLate = r.status === "late";
                  const isUnmarked = r.status === "unmarked";
                  const isSelected = !isReadOnly && selectedUserIds.includes(r.user_id);

                  return (
                    <tr
                      key={r.user_id}
                      className={`hover:bg-slate-50/60 dark:hover:bg-slate-850/60 transition ${
                        isSelected ? "bg-amber-50/40 dark:bg-amber-950/20" : ""
                      }`}
                    >
                      {/* Checkbox (Warden only) */}
                      {!isReadOnly && (
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectUser(r.user_id)}
                            className="rounded accent-amber-600 cursor-pointer"
                          />
                        </td>
                      )}

                      {/* Room, Bed & PG */}
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 font-mono text-[11px]">
                            {r.room_no || "N/A"}
                          </span>
                          <span className="text-slate-500 font-normal">{r.bed_label || "Bed"}</span>
                        </div>
                        <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-amber-500" />
                          {r.property_name || "PG Hostel"}
                        </div>
                      </td>

                      {/* Resident Info */}
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900 dark:text-white">{r.user_name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{r.user_phone || r.user_email || "-"}</div>
                      </td>

                      {/* Rent Paid / Unpaid Status */}
                      <td className="py-3 px-4">
                        {r.rent_status === "paid" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3" />
                            PAID
                          </span>
                        ) : r.rent_status === "pending" || r.rent_status === "partial" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <Clock className="w-3 h-3" />
                            DUE: {formatCurrency(r.rent_outstanding)}
                          </span>
                        ) : r.rent_status === "overdue" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            <AlertCircle className="w-3 h-3" />
                            OVERDUE
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No Bill</span>
                        )}
                      </td>

                      {/* Current Status Badge & Self-Checkin Indicator */}
                      <td className="py-3 px-4 text-center">
                        <div>
                          {isPresent ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              PRESENT
                            </span>
                          ) : isAbsent ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                              <XCircle className="w-3.5 h-3.5" />
                              ABSENT
                            </span>
                          ) : isLeave ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                              ON LEAVE
                            </span>
                          ) : isLate ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                              LATE
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-850 text-slate-500 border border-slate-200 dark:border-slate-800">
                              NOT MARKED
                            </span>
                          )}

                          {r.is_self_checkin && (
                            <span className="block text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                              📱 Customer Self Check-In
                            </span>
                          )}
                          {!r.is_self_checkin && r.marked_by_name && (
                            <span className="block text-[10px] text-slate-400 font-medium mt-0.5">
                              Marked by {r.marked_by_name}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Action Buttons (Warden only) */}
                      {!isReadOnly && (
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Present Button */}
                            <button
                              type="button"
                              onClick={() => handleMark(r.user_id, "present")}
                              disabled={markingUserId === r.user_id}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                isPresent
                                  ? "bg-emerald-600 text-white shadow-xs"
                                  : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-600 hover:text-white"
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Present
                            </button>

                            {/* Absent Button */}
                            <button
                              type="button"
                              onClick={() => handleMark(r.user_id, "absent")}
                              disabled={markingUserId === r.user_id}
                              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                isAbsent
                                  ? "bg-rose-600 text-white shadow-xs"
                                  : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-600 hover:text-white"
                              }`}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Absent
                            </button>

                            {/* Leave Button */}
                            <button
                              type="button"
                              onClick={() => handleMark(r.user_id, "leave")}
                              disabled={markingUserId === r.user_id}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                isLeave
                                  ? "bg-amber-600 text-white"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-amber-100 dark:hover:bg-amber-950/40"
                              }`}
                            >
                              Leave
                            </button>

                            {/* Late Button */}
                            <button
                              type="button"
                              onClick={() => handleMark(r.user_id, "late")}
                              disabled={markingUserId === r.user_id}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                isLate
                                  ? "bg-purple-600 text-white shadow-xs"
                                  : "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-600 hover:text-white"
                              }`}
                            >
                              Late
                            </button>
                          </div>
                        </td>
                      )}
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
