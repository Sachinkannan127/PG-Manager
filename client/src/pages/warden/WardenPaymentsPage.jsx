import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Receipt,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Filter,
  DollarSign,
  PlusCircle,
  CreditCard,
  Building2,
  Calendar,
  X,
  FileText,
  KeyRound,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import api from "../../api/client";
import { formatCurrency, rupeesToPaise } from "../../utils/currency";
import { formatDateTime } from "../../utils/date";
import { Modal } from "../../components/common/Modal";

export function WardenPaymentsPage() {
  const queryClient = useQueryClient();
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("invoices"); // "invoices" | "transactions"
  const [txnSearch, setTxnSearch] = useState("");

  // Payment modal state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [payAmountRupees, setPayAmountRupees] = useState(0);
  const [payMethod, setPayMethod] = useState("cash");
  const [payError, setPayError] = useState("");

  // Recreate customer credentials state
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetResult, setResetResult] = useState(null);

  const resetCredentialsMutation = useMutation({
    mutationFn: async (tenantId) => {
      const res = await api.post(`/tenants/${tenantId}/reset-credentials`);
      return res.data;
    },
    onSuccess: (data) => {
      setResetResult(data);
      setResetModalOpen(true);
    },
  });

  // Fetch invoices for selected month
  const { data: invoices, isLoading } = useQuery({
    queryKey: ["warden-invoices", selectedMonth, statusFilter],
    queryFn: async () => {
      let url = `/invoices?period_month=${selectedMonth}`;
      if (statusFilter && statusFilter !== "all") url += `&status=${statusFilter}`;
      const res = await api.get(url);
      return res.data;
    },
  });

  // Fetch completed payment transactions (online Razorpay & recorded cash/upi)
  const { data: completedPayments, isLoading: isPaymentsLoading } = useQuery({
    queryKey: ["warden-payment-transactions"],
    queryFn: async () => {
      const res = await api.get("/payments?limit=50");
      return res.data;
    },
  });

  // Record payment mutation
  const recordPayMutation = useMutation({
    mutationFn: async ({ invoiceId, amountPaise, method }) => {
      return await api.post(`/invoices/${invoiceId}/manual-payment`, {
        amount: amountPaise,
        method,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["warden-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["warden-payment-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["recent-payments"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setPayModalOpen(false);
      setSelectedInvoice(null);
      setPayError("");
    },
    onError: (err) => {
      setPayError(err.response?.data?.error || "Failed to record payment");
    },
  });

  const openPayModal = (inv) => {
    setSelectedInvoice(inv);
    setPayAmountRupees(inv.outstanding_amount / 100);
    setPayMethod("cash");
    setPayError("");
    setPayModalOpen(true);
  };

  const handleRecordPayment = (e) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const amountPaise = rupeesToPaise(payAmountRupees);
    if (amountPaise <= 0) {
      setPayError("Please enter a valid amount greater than ₹0");
      return;
    }
    if (amountPaise > selectedInvoice.outstanding_amount) {
      setPayError(
        `Amount cannot exceed outstanding balance of ₹${(selectedInvoice.outstanding_amount / 100).toFixed(2)}`
      );
      return;
    }
    recordPayMutation.mutate({
      invoiceId: selectedInvoice.id,
      amountPaise,
      method: payMethod,
    });
  };

  // Filtered invoices
  const filteredInvoices = (invoices || []).filter((inv) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      inv.tenant_name?.toLowerCase().includes(s) ||
      inv.room_no?.toLowerCase().includes(s) ||
      inv.tenant_phone?.toLowerCase().includes(s)
    );
  });

  // Filtered completed transactions
  const filteredTransactions = (completedPayments || []).filter((p) => {
    if (!txnSearch) return true;
    const s = txnSearch.toLowerCase();
    return (
      p.tenant_name?.toLowerCase().includes(s) ||
      p.tenant_phone?.toLowerCase().includes(s) ||
      p.room_no?.toLowerCase().includes(s) ||
      p.property_name?.toLowerCase().includes(s) ||
      p.method?.toLowerCase().includes(s) ||
      p.razorpay_payment_id?.toLowerCase().includes(s) ||
      p.razorpay_order_id?.toLowerCase().includes(s)
    );
  });

  // Compute local summary
  const totalBilled = (invoices || []).reduce((acc, i) => acc + (i.total_amount || 0), 0);
  const totalCollected = (invoices || []).reduce((acc, i) => acc + (i.paid_amount || 0), 0);
  const totalOutstanding = (invoices || []).reduce((acc, i) => acc + (i.outstanding_amount || 0), 0);
  const overdueCount = (invoices || []).filter((i) => i.status === "overdue").length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-6 h-6 text-indigo-500" />
            Customer Rent & Payment Monitor
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Check which customers have paid their rent, who owes pending dues, and record direct cash/UPI payments.
          </p>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <label className="text-xs font-bold text-slate-500">Billing Month:</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Financial Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Billed</span>
          <span className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 block">
            {formatCurrency(totalBilled)}
          </span>
          <span className="text-[10px] text-slate-400 mt-1 block">{(invoices || []).length} Invoices</span>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 block">Total Paid</span>
          <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
            {formatCurrency(totalCollected)}
          </span>
          <span className="text-[10px] text-emerald-600/80 mt-1 block">
            {totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0}% Collection Rate
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block">Pending Balance</span>
          <span className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5 block">
            {formatCurrency(totalOutstanding)}
          </span>
          <span className="text-[10px] text-amber-600/80 mt-1 block">Due this month</span>
        </div>

        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block">Overdue Invoices</span>
          <span className="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-0.5 block">
            {overdueCount}
          </span>
          <span className="text-[10px] text-rose-600/80 mt-1 block">Past due date</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4 sm:gap-8">
        <button
          onClick={() => setActiveTab("invoices")}
          className={`pb-3 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition cursor-pointer ${
            activeTab === "invoices"
              ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Rent Invoices & Pending Dues</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {filteredInvoices.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("transactions")}
          className={`pb-3 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition cursor-pointer ${
            activeTab === "transactions"
              ? "border-emerald-600 text-emerald-600 dark:text-emerald-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Completed Payments Received (Live)</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            {completedPayments?.length || 0}
          </span>
        </button>
      </div>

      {activeTab === "invoices" ? (
        <>
          {/* Control Toolbar */}
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by customer name, room, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-200"
              />
            </div>

            {/* Status Filters */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-[11px]">
              {["all", "paid", "pending", "overdue"].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg font-bold capitalize transition ${
                    statusFilter === st
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Invoices Table */}
          <div className="overflow-hidden rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
            {isLoading ? (
              <div className="py-16 text-center text-slate-400 text-xs">Loading customer rent invoices...</div>
            ) : filteredInvoices.length === 0 ? (
              <div className="py-16 text-center">
                <Receipt className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No rent invoices found</p>
                <p className="text-xs text-slate-400 mt-1">Try selecting a different month or status filter.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-850 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Room</th>
                      <th className="py-3 px-4">Customer Name</th>
                      <th className="py-3 px-4">Total Amount</th>
                      <th className="py-3 px-4">Amount Paid</th>
                      <th className="py-3 px-4">Due Balance</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredInvoices.map((inv) => {
                      const isPaid = inv.status === "paid";
                      const isPending = inv.status === "pending" || inv.status === "partial";
                      const isOverdue = inv.status === "overdue";

                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-850/60 transition"
                        >
                          {/* Room */}
                          <td className="py-3 px-4 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            Room {inv.room_no || "N/A"}
                          </td>

                          {/* Customer Info */}
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-slate-900 dark:text-white">{inv.tenant_name}</div>
                            <div className="text-[11px] text-slate-400">{inv.tenant_phone || "-"}</div>
                          </td>

                          {/* Total */}
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                            {formatCurrency(inv.total_amount)}
                          </td>

                          {/* Paid */}
                          <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(inv.paid_amount)}
                          </td>

                          {/* Outstanding */}
                          <td className="py-3 px-4 font-extrabold text-amber-600 dark:text-amber-400">
                            {formatCurrency(inv.outstanding_amount)}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4 text-center">
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                <CheckCircle2 className="w-3 h-3" />
                                PAID
                              </span>
                            ) : isPending ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                <Clock className="w-3 h-3" />
                                PENDING
                              </span>
                            ) : isOverdue ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                <AlertCircle className="w-3 h-3" />
                                OVERDUE
                              </span>
                            ) : (
                              <span className="text-slate-400 uppercase text-[10px]">{inv.status}</span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => resetCredentialsMutation.mutate(inv.tenant_id)}
                                disabled={resetCredentialsMutation.isPending}
                                title="Recreate Customer Account Credentials"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Recreate</span>
                              </button>

                              {!isPaid && (
                                <button
                                  type="button"
                                  onClick={() => openPayModal(inv)}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer shadow-xs"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Collect</span>
                                </button>
                              )}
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
        </>
      ) : (
        <>
          {/* Completed Transactions Toolbar */}
          <div className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search transactions by customer, room, property, or order ID..."
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-200"
              />
            </div>

            <div className="text-xs text-slate-500 font-medium">
              Showing <strong className="text-slate-800 dark:text-slate-200">{filteredTransactions.length}</strong> recorded transaction(s)
            </div>
          </div>

          {/* Completed Transactions Table */}
          <div className="overflow-hidden rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
            {isPaymentsLoading ? (
              <div className="py-16 text-center text-slate-400 text-xs">Loading completed transactions...</div>
            ) : filteredTransactions.length === 0 ? (
              <div className="py-16 text-center">
                <Receipt className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No completed payment records found</p>
                <p className="text-xs text-slate-400 mt-1">
                  When a customer pays online via Razorpay or cash is collected, the receipt will show here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-850 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Date & Time</th>
                      <th className="py-3 px-4">Customer Details</th>
                      <th className="py-3 px-4">Room & Property</th>
                      <th className="py-3 px-4">Billing Month</th>
                      <th className="py-3 px-4">Amount Paid</th>
                      <th className="py-3 px-4">Payment Method</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Transaction / Order ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTransactions.map((p) => {
                      const isOnline = p.method === "razorpay" || p.method === "online";

                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-850/60 transition"
                        >
                          {/* Date */}
                          <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                            {p.created_at ? formatDateTime(p.created_at) : "-"}
                          </td>

                          {/* Customer */}
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-slate-900 dark:text-white">{p.tenant_name}</div>
                            <div className="text-[11px] text-slate-400">{p.tenant_phone || "-"}</div>
                          </td>

                          {/* Room / Property */}
                          <td className="py-3 px-4">
                            <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                              Room {p.room_no || "N/A"}
                            </div>
                            <div className="text-[11px] text-slate-400">{p.property_name || "PG"}</div>
                          </td>

                          {/* Period */}
                          <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                            {p.period_month || "-"}
                          </td>

                          {/* Amount */}
                          <td className="py-3 px-4 font-extrabold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(p.amount)}
                          </td>

                          {/* Method */}
                          <td className="py-3 px-4">
                            {isOnline ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                <CreditCard className="w-3 h-3" />
                                Razorpay Online
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 uppercase">
                                {p.method}
                              </span>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 uppercase">
                              <CheckCircle2 className="w-3 h-3" />
                              {p.status}
                            </span>
                          </td>

                          {/* Transaction / Order ID */}
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                            {p.razorpay_payment_id || p.razorpay_order_id || p.id}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Collect / Record Payment Modal */}
      {payModalOpen && selectedInvoice && (
        <Modal
          isOpen={payModalOpen}
          onClose={() => setPayModalOpen(false)}
          title={`Collect Payment · Room ${selectedInvoice.room_no || ""}`}
        >
          <form onSubmit={handleRecordPayment} className="space-y-4">
            {payError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs border border-rose-200">
                {payError}
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{selectedInvoice.tenant_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice Month:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{selectedInvoice.period_month}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Outstanding Due:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">
                  {formatCurrency(selectedInvoice.outstanding_amount)}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Payment Amount (₹)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                max={selectedInvoice.outstanding_amount / 100}
                value={payAmountRupees}
                onChange={(e) => setPayAmountRupees(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-bold rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Payment Method
              </label>
              <div className="grid grid-cols-2 gap-2">
                {["cash", "upi"].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold uppercase transition ${
                      payMethod === m
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={recordPayMutation.isPending}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition disabled:opacity-50"
              >
                {recordPayMutation.isPending ? "Recording..." : "Record Payment"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Recreate Customer Credentials Modal */}
      {resetModalOpen && resetResult && (
        <Modal
          isOpen={resetModalOpen}
          onClose={() => setResetModalOpen(false)}
          title="Customer Account Credentials Recreated"
        >
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-800 dark:text-emerald-300 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Customer Account Recreated!
              </div>
              <p className="text-xs">
                Customer: <span className="font-semibold">{resetResult.tenant_name}</span> ({resetResult.tenant_email})
              </p>
              <div className="mt-2 pt-2 border-t border-emerald-200 dark:border-emerald-800">
                <span className="text-xs font-semibold block text-emerald-800 dark:text-emerald-300">
                  New Temporary Password:
                </span>
                <div className="mt-1 p-2.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg font-mono text-base font-bold text-emerald-900 dark:text-emerald-200 select-all">
                  {resetResult.temporary_password}
                </div>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  Share this temporary password with the customer. They can now log in immediately and set their password.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition"
              >
                Done
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
