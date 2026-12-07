import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Receipt,
  FileDown,
  CreditCard,
  IndianRupee,
  Filter,
  CheckCircle2,
  Calendar,
  AlertCircle,
} from "lucide-react";
import api from "../../api/client";
import { formatCurrency, paiseToRupees, rupeesToPaise } from "../../utils/currency";
import { formatDate } from "../../utils/date";
import { InvoiceStatusBadge } from "../../components/common/StatusBadge";
import { Modal } from "../../components/common/Modal";
import { EmptyState } from "../../components/common/EmptyState";
import { TableSkeleton } from "../../components/common/LoadingSkeleton";

export function InvoicesPage() {
  const queryClient = useQueryClient();

  const [periodMonthFilter, setPeriodMonthFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [propertyFilter, setPropertyFilter] = useState("");

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [payAmountRupees, setPayAmountRupees] = useState(0);
  const [payMethod, setPayMethod] = useState("cash");
  const [payNotes, setPayNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);

  // Fetch properties
  const { data: properties } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      return res.data;
    },
  });

  // Fetch invoices
  const { data: invoices, isLoading } = useQuery({
    queryKey: ["invoices", periodMonthFilter, statusFilter, propertyFilter],
    queryFn: async () => {
      const params = {};
      if (periodMonthFilter) params.period_month = periodMonthFilter;
      if (statusFilter && statusFilter !== "all") params.status = statusFilter;
      if (propertyFilter) params.property_id = propertyFilter;

      const res = await api.get("/invoices", { params });
      return res.data;
    },
  });

  const manualPayMutation = useMutation({
    mutationFn: async ({ invoiceId, payload }) => {
      return await api.post(`/invoices/${invoiceId}/manual-payment`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setPaymentModalOpen(false);
      setSelectedInvoice(null);
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to record payment");
    },
  });

  const openPaymentModal = (inv) => {
    setSelectedInvoice(inv);
    setPayAmountRupees(paiseToRupees(inv.outstanding_amount));
    setPayMethod("cash");
    setPayNotes("");
    setErrorMsg("");
    setPaymentModalOpen(true);
  };

  const handlePaymentSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!selectedInvoice) return;

    manualPayMutation.mutate({
      invoiceId: selectedInvoice.id,
      payload: {
        amount: rupeesToPaise(payAmountRupees),
        method: payMethod,
        notes: payNotes.trim() || null,
      },
    });
  };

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
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Rent Invoices & Billing</h2>
          <p className="text-sm text-slate-500">
            Monthly rent bills, late fee computations, manual payment records & PDF receipts.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {/* Property */}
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

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
          >
            <option value="all">All Payment Statuses</option>
            <option value="pending">Pending</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>

          {/* Month input */}
          <input
            type="month"
            value={periodMonthFilter}
            onChange={(e) => setPeriodMonthFilter(e.target.value)}
            placeholder="Select Month"
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
          />

          {periodMonthFilter && (
            <button
              onClick={() => setPeriodMonthFilter("")}
              className="text-xs text-indigo-600 hover:underline font-medium"
            >
              Clear month
            </button>
          )}
        </div>
      </div>

      {/* Invoices Table */}
      {isLoading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : invoices?.length === 0 ? (
        <EmptyState
          title="No invoices found"
          description="There are no invoices matching your filters."
          icon={Receipt}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Resident</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Base Rent</th>
                  <th className="py-3 px-4">Late Fee</th>
                  <th className="py-3 px-4">Paid</th>
                  <th className="py-3 px-4">Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {invoices?.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div>
                        <p className="font-bold text-slate-900">{inv.tenant_name}</p>
                        <p className="text-xs text-slate-500">
                          {inv.property_name} {inv.room_no ? `(Room ${inv.room_no})` : ""}
                        </p>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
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
                    <td className="py-3.5 px-4">
                      <InvoiceStatusBadge status={inv.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {inv.outstanding_amount > 0 && (
                          <button
                            onClick={() => openPaymentModal(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg border border-indigo-200 transition"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Record Pay
                          </button>
                        )}
                        <button
                          onClick={() => handleDownloadReceipt(inv.id, inv.period_month)}
                          disabled={isDownloading}
                          title="Download PDF Receipt"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Manual Payment Modal */}
      <Modal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Record Cash / UPI Manual Payment"
      >
        <form onSubmit={handlePaymentSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs text-slate-600">
            <p>
              Resident: <span className="font-bold text-slate-900">{selectedInvoice?.tenant_name}</span>
            </p>
            <p>Period: {selectedInvoice?.period_month}</p>
            <p>
              Outstanding Balance:{" "}
              <span className="font-bold text-rose-600">
                {formatCurrency(selectedInvoice?.outstanding_amount)}
              </span>
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Payment Method
            </label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="cash">Cash in Hand</option>
              <option value="upi_manual">UPI Manual Transfer (GPay / PhonePe / Paytm)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Amount Received (₹)
            </label>
            <input
              type="number"
              min={1}
              max={selectedInvoice ? paiseToRupees(selectedInvoice.outstanding_amount) : undefined}
              required
              value={payAmountRupees}
              onChange={(e) => setPayAmountRupees(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Transaction Notes / Remarks (Optional)
            </label>
            <input
              type="text"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="e.g. Paid cash directly to owner at reception"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={manualPayMutation.isPending}
              className="px-4 py-2 bg-emerald-600 text-white text-sm font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              {manualPayMutation.isPending ? "Recording..." : "Record Payment"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

