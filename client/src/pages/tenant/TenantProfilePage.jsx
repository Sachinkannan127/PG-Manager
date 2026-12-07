import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  User,
  Mail,
  Phone,
  Shield,
  Building2,
  BedDouble,
  KeyRound,
  Calendar,
  IndianRupee,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/client";
import { formatCurrency } from "../../utils/currency";
import { formatDate } from "../../utils/date";

export function TenantProfilePage() {
  const { user } = useAuth();

  const { data: tenancy } = useQuery({
    queryKey: ["my-tenancy"],
    queryFn: async () => {
      const res = await api.get("/me/tenancy");
      return res.data;
    },
  });

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Resident Profile</h2>
        <p className="text-sm text-slate-500">Your personal details and allocated stay information.</p>
      </div>

      {/* Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-700 font-bold text-2xl flex items-center justify-center border border-indigo-100">
            {user?.name?.charAt(0) || "T"}
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">{user?.name}</h3>
            <p className="text-xs text-slate-500 capitalize">{user?.role} Resident</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
          <div className="p-3 bg-slate-50 rounded-xl space-y-1">
            <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
              <Mail className="w-3.5 h-3.5" /> Email
            </span>
            <p className="text-sm font-semibold text-slate-800">{user?.email}</p>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl space-y-1">
            <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
              <Phone className="w-3.5 h-3.5" /> Phone
            </span>
            <p className="text-sm font-semibold text-slate-800">{user?.phone}</p>
          </div>

          {user?.emergency_contact && (
            <div className="p-3 bg-slate-50 rounded-xl space-y-1 sm:col-span-2">
              <span className="text-xs text-amber-700 font-medium flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-amber-600" /> Emergency Contact
              </span>
              <p className="text-sm font-semibold text-slate-800">{user.emergency_contact}</p>
            </div>
          )}
        </div>
      </div>

      {/* Current Tenancy Terms */}
      {tenancy && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-slate-100">
            <Building2 className="w-4 h-4 text-indigo-600" />
            Stay & Terms Information
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium">Property</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{tenancy.property_name}</p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium">Room & Bed</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                Room {tenancy.room_no || "N/A"} - {tenancy.bed_label}
              </p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium">Monthly Rent</span>
              <p className="text-sm font-bold text-emerald-600 mt-0.5">
                {formatCurrency(tenancy.monthly_rent)}
              </p>
              <span className="text-[11px] text-slate-400">Due on {tenancy.due_day}th</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium">Security Deposit</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {formatCurrency(tenancy.deposit)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Security Section */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Security & Password</h4>
          <p className="text-xs text-slate-500">Keep your portal access password updated.</p>
        </div>
        <Link
          to="/change-password"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
        >
          <KeyRound className="w-3.5 h-3.5" />
          Change Password
        </Link>
      </div>
    </div>
  );
}

