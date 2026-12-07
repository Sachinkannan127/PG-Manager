import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Users, Search, UserPlus, Phone, Mail, Building2, BedDouble, ChevronRight } from "lucide-react";
import api from "../../api/client";
import { formatCurrency } from "../../utils/currency";
import { formatDate } from "../../utils/date";
import { EmptyState } from "../../components/common/EmptyState";
import { TableSkeleton } from "../../components/common/LoadingSkeleton";

export function TenantsPage() {
  const [search, setSearch] = useState("");
  const [propertyFilter, setPropertyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");

  const { data: properties } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      return res.data;
    },
  });

  const { data: tenants, isLoading } = useQuery({
    queryKey: ["tenants", search, propertyFilter, statusFilter],
    queryFn: async () => {
      const params = {};
      if (search) params.search = search;
      if (propertyFilter) params.property_id = propertyFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get("/tenants", { params });
      return res.data;
    },
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Tenants & Residents</h2>
          <p className="text-sm text-slate-500">
            Active resident profiles, room allocations, and tenancy histories.
          </p>
        </div>
        <Link
          to="/owner/onboard"
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-xs transition"
        >
          <UserPlus className="w-4 h-4" />
          Onboard Tenant
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-4 justify-between items-center">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, room, phone..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={propertyFilter}
            onChange={(e) => setPropertyFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
          >
            <option value="">All Properties</option>
            {properties?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
          >
            <option value="active">Active Tenancies</option>
            <option value="ended">Past / Ended</option>
            <option value="all">All Records</option>
          </select>
        </div>
      </div>

      {/* Tenants Table */}
      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : tenants?.length === 0 ? (
        <EmptyState
          title="No tenants found"
          description="No residents match your search or filter criteria."
          actionText="Onboard New Tenant"
          onAction={() => window.location.assign("/owner/onboard")}
          icon={Users}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Resident</th>
                  <th className="py-3 px-4">Property & Room</th>
                  <th className="py-3 px-4">Monthly Rent</th>
                  <th className="py-3 px-4">Deposit</th>
                  <th className="py-3 px-4">Move-in Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tenants?.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div>
                        <p className="font-bold text-slate-900">{t.tenant_name}</p>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3 text-slate-400" />
                            {t.tenant_email}
                          </span>
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-400" />
                            {t.tenant_phone}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div>
                        <p className="font-medium text-slate-800">{t.property_name}</p>
                        <p className="text-xs text-slate-500">
                          Room {t.room_no || "N/A"} - {t.bed_label}
                        </p>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {formatCurrency(t.monthly_rent)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {formatCurrency(t.deposit)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {formatDate(t.start_date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                          t.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {t.status === "active" ? "Active" : "Ended"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        to={`/owner/tenants/${t.tenant_id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                      >
                        Profile <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

