import React from "react";

export function BedStatusBadge({ status }) {
  const configs = {
    vacant: {
      bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      dot: "bg-emerald-500",
      label: "Vacant",
    },
    occupied: {
      bg: "bg-indigo-50 text-indigo-700 border-indigo-200",
      dot: "bg-indigo-500",
      label: "Occupied",
    },
    maintenance: {
      bg: "bg-amber-50 text-amber-700 border-amber-200",
      dot: "bg-amber-500",
      label: "Maintenance",
    },
  };
  const config = configs[status] || configs.vacant;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${config.bg}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

export function InvoiceStatusBadge({ status }) {
  const configs = {
    paid: {
      bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      label: "Paid",
    },
    partial: {
      bg: "bg-blue-50 text-blue-700 border-blue-200",
      label: "Partial",
    },
    pending: {
      bg: "bg-amber-50 text-amber-700 border-amber-200",
      label: "Pending",
    },
    overdue: {
      bg: "bg-rose-50 text-rose-700 border-rose-200",
      label: "Overdue",
    },
  };
  const config = configs[status] || configs.pending;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider border ${config.bg}`}
    >
      {config.label}
    </span>
  );
}

export function ComplaintStatusBadge({ status }) {
  const configs = {
    open: {
      bg: "bg-rose-50 text-rose-700 border-rose-200",
      label: "Open",
    },
    assigned: {
      bg: "bg-purple-50 text-purple-700 border-purple-200",
      label: "Assigned",
    },
    in_progress: {
      bg: "bg-amber-50 text-amber-700 border-amber-200",
      label: "In Progress",
    },
    resolved: {
      bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      label: "Resolved",
    },
    closed: {
      bg: "bg-slate-100 text-slate-700 border-slate-200",
      label: "Closed",
    },
  };
  const config = configs[status] || configs.open;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${config.bg}`}
    >
      {config.label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const configs = {
    urgent: "bg-red-100 text-red-800 border-red-300",
    high: "bg-orange-100 text-orange-800 border-orange-300",
    medium: "bg-blue-100 text-blue-800 border-blue-300",
    low: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span
      className={`px-2 py-0.5 rounded text-xs font-medium border uppercase tracking-wider ${
        configs[priority] || configs.medium
      }`}
    >
      {priority}
    </span>
  );
}

