import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, Calendar, Megaphone } from "lucide-react";
import api from "../../api/client";
import { formatDateTime } from "../../utils/date";
import { EmptyState } from "../../components/common/EmptyState";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";

export function TenantNoticesPage() {
  const { data: notices, isLoading } = useQuery({
    queryKey: ["notices"],
    queryFn: async () => {
      const res = await api.get("/notices");
      return res.data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Community Notices</h2>
        <p className="text-sm text-slate-500">
          Official PG announcements, maintenance schedules, and holiday notifications.
        </p>
      </div>

      {isLoading ? (
        <CardSkeleton count={3} />
      ) : notices?.length === 0 ? (
        <EmptyState
          title="No notices"
          description="There are currently no active announcements from management."
          icon={Bell}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {notices?.map((n) => (
            <div
              key={n.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 space-y-3"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    n.property_id
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-purple-50 text-purple-700 border-purple-200"
                  }`}
                >
                  {n.property_name || "All Properties"}
                </span>
                <span className="text-xs text-slate-400">{formatDateTime(n.created_at)}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{n.title}</h3>
              <p className="text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">{n.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

