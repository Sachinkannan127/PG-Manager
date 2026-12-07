import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Receipt, FileDown, CreditCard, Calendar, IndianRupee } from "lucide-react";
import api from "../../api/client";
import { formatCurrency, paiseToRupees } from "../../utils/currency";
import { formatDate } from "../../utils/date";
import { InvoiceStatusBadge } from "../../components/common/StatusBadge";
import { EmptyState } from "../../components/common/EmptyState";
import { TableSkeleton } from "../../components/common/LoadingSkeleton";

export function TenantInvoicesPage() {
  const [isDownloading, setIsDownloading] = useState(false);

  const { data: invoices, isLoading } = useQuery({
    queryKey: ["my-invoices"],
    queryFn: async () => {
      const res = await api.get("/me/invoices");
      return res.data;
    },
  });

  const handleDownloadReceipt = async (invId, periodMonth) => {
    try {
      setIsDownloading(true);
      const res = await api.get(`/invoices/${invId}/receipt`, {
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `receipt_${periodMonth}_${invId.slice(-6)}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      alert("Failed to download PDF receipt.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Rent Receipts & History</h2>
        <p className="text-sm text-slate-500">
          View all past invoices, download tax/rent receipts, and monitor dues.
        </p>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} cols={6} />
      ) : invoices?.length === 0 ? (
        <EmptyState
          title="No invoices found"
          description="You don't have any rent invoices generated yet."
          icon={Receipt}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[620px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Base Rent</th>
                  <th className="py-3 px-4">Late Fee</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Outstanding</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {invoices?.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      {inv.period_month}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {formatCurrency(inv.base_amount)}
                    </td>
                    <td className="py-3.5 px-4 text-rose-600 font-medium">
                      {inv.late_fee > 0 ? formatCurrency(inv.late_fee) : "-"}
                    </td>
                    <td className="py-3.5 px-4 text-emerald-600 font-semibold">
                      {formatCurrency(inv.paid_amount)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      {formatCurrency(inv.outstanding_amount)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {formatDate(inv.due_date)}
                    </td>
                    <td className="py-3.5 px-4">
                      <InvoiceStatusBadge status={inv.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDownloadReceipt(inv.id, inv.period_month)}
                        disabled={isDownloading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        PDF Receipt
                      </button>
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

