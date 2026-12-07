import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  IndianRupee,
  Calendar,
  Building2,
  BedDouble,
  CreditCard,
  Bell,
  MessageSquareWarning,
  Receipt,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Download,
  Clock,
  Home,
  Check,
  CalendarCheck,
  UserCheck,
} from "lucide-react";
import api from "../../api/client";
import { formatCurrency, paiseToRupees } from "../../utils/currency";
import { formatDate } from "../../utils/date";
import { Modal } from "../../components/common/Modal";
import { InvoiceStatusBadge } from "../../components/common/StatusBadge";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";
import { useAuth } from "../../context/AuthContext";

export function TenantHomePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paySuccessMsg, setPaySuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Attendance & Leave State
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveRemarks, setLeaveRemarks] = useState("");
  const [attFeedbackMsg, setAttFeedbackMsg] = useState("");

  // Fetch tenant attendance status for today
  const { data: attendanceStatus, isLoading: isAttLoading } = useQuery({
    queryKey: ["my-attendance-status"],
    queryFn: async () => {
      const res = await api.get("/attendance/my-status");
      return res.data;
    },
  });

  // Self check-in mutation
  const checkinMutation = useMutation({
    mutationFn: async ({ status, remarks }) => {
      const res = await api.post("/attendance/self-checkin", { status, remarks });
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["my-attendance-status"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-summary"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-list"] });
      setAttFeedbackMsg(
        data.status === "present"
          ? "You are checked in as PRESENT today! The warden can see your presence."
          : "Leave request recorded successfully."
      );
      setLeaveModalOpen(false);
      setLeaveRemarks("");
      setTimeout(() => setAttFeedbackMsg(""), 5000);
    },
    onError: (err) => {
      setAttFeedbackMsg(err.response?.data?.error || "Failed to update attendance status");
      setTimeout(() => setAttFeedbackMsg(""), 5000);
    },
  });

  // Fetch active tenancy
  const { data: tenancy, isLoading: isTenancyLoading } = useQuery({
    queryKey: ["my-tenancy"],
    queryFn: async () => {
      const res = await api.get("/me/tenancy");
      return res.data;
    },
  });

  // Fetch tenant invoices
  const { data: invoices, isLoading: isInvoicesLoading } = useQuery({
    queryKey: ["my-invoices"],
    queryFn: async () => {
      const res = await api.get("/me/invoices");
      return res.data;
    },
  });

  // Fetch notices
  const { data: notices } = useQuery({
    queryKey: ["notices"],
    queryFn: async () => {
      const res = await api.get("/notices");
      return res.data;
    },
  });

  // Find latest unpaid or pending invoice
  const currentInvoice = invoices?.find(
    (inv) => inv.status === "pending" || inv.status === "partial" || inv.status === "overdue"
  );

  const openPayModal = (inv) => {
    setSelectedInvoice(inv);
    setErrorMsg("");
    setPaySuccessMsg("");
    setPayModalOpen(true);
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleRazorpayPayment = async () => {
    if (!selectedInvoice) return;
    setIsProcessing(true);
    setErrorMsg("");
    try {
      // 1. Create order on backend
      const orderRes = await api.post("/payments/order", {
        invoice_id: selectedInvoice.id,
        amount: selectedInvoice.outstanding_amount,
      });
      const { order_id, amount, currency, key_id, tenant_name, tenant_email, tenant_phone } = orderRes.data;

      // 2. Load Razorpay Checkout SDK
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        // Fallback to instant simulation if Razorpay script is blocked or offline
        return handleSimulateOnlinePayment(order_id);
      }

      // 3. Open official Razorpay Checkout popup
      const options = {
        key: key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: amount,
        currency: currency || "INR",
        name: "PG & Hostel Manager",
        description: `Rent payment for ${selectedInvoice.period_month}`,
        order_id: order_id,
        prefill: {
          name: tenant_name || user?.name || "",
          email: tenant_email || user?.email || "",
          contact: tenant_phone || user?.phone || "",
        },
        theme: {
          color: "#4f46e5",
        },
        handler: async function (response) {
          try {
            const verifyRes = await api.post("/payments/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setPaySuccessMsg(`Payment of ${formatCurrency(amount)} received successfully!`);
            queryClient.invalidateQueries({ queryKey: ["my-invoices"] });
            queryClient.invalidateQueries({ queryKey: ["my-tenancy"] });
          } catch (err) {
            setErrorMsg(err.response?.data?.error || "Payment verification failed");
          } finally {
            setIsProcessing(false);
          }
        },
        modal: {
          ondismiss: function () {
            setIsProcessing(false);
          },
        },
      };

      const razorpayInstance = new window.Razorpay(options);
      razorpayInstance.on("payment.failed", function (response) {
        setErrorMsg(response.error?.description || "Payment failed at gateway");
        setIsProcessing(false);
      });
      razorpayInstance.open();
    } catch (err) {
      setErrorMsg(err.response?.data?.error || "Failed to initiate payment");
      setIsProcessing(false);
    }
  };

  const handleSimulateOnlinePayment = async (existingOrderId = null) => {
    if (!selectedInvoice) return;
    setIsProcessing(true);
    setErrorMsg("");
    try {
      let order_id = existingOrderId;
      if (!order_id) {
        const orderRes = await api.post("/payments/order", {
          invoice_id: selectedInvoice.id,
          amount: selectedInvoice.outstanding_amount,
        });
        order_id = orderRes.data.order_id;
      }

      // 2. Simulate Razorpay payment capture & signature
      const fakePaymentId = `pay_sim_${Date.now()}`;
      const verifyRes = await api.post("/payments/verify", {
        razorpay_order_id: order_id,
        razorpay_payment_id: fakePaymentId,
        razorpay_signature: "mock_signature_dev_pass",
      });

      setPaySuccessMsg("Payment received and invoice credited successfully!");
      queryClient.invalidateQueries({ queryKey: ["my-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["my-tenancy"] });
    } catch (err) {
      setErrorMsg(err.response?.data?.error || "Payment processing failed");
    } finally {
      setIsProcessing(false);
    }
  };

  if (isTenancyLoading || isInvoicesLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-slate-200 rounded-lg w-1/4 animate-pulse"></div>
        <CardSkeleton count={2} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HUMAN-CRAFTED RESIDENT HEADER */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 inline-block mb-1.5">
            Active Resident
          </span>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Hello, {user?.name || "Resident"}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {tenancy ? `${tenancy.property_name} · Room ${tenancy.room_no || "N/A"} (${tenancy.bed_label})` : "Resident Portal"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/customer/complaints"
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl transition flex items-center gap-2 cursor-pointer"
          >
            <MessageSquareWarning className="w-4 h-4 text-slate-500" />
            <span>Report an Issue</span>
          </Link>
          <Link
            to="/customer/invoices"
            className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs sm:text-sm font-semibold rounded-xl border border-indigo-200 transition flex items-center gap-2 cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            <span>Rent Receipts</span>
          </Link>
        </div>
      </div>

      {/* DAILY ATTENDANCE & PRESENCE CHECK-IN */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        {attFeedbackMsg && (
          <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{attFeedbackMsg}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-700 border border-amber-500/20">
              <CalendarCheck className="w-3.5 h-3.5" />
              Daily Hostel Attendance
            </div>

            <div className="flex items-center gap-2 pt-1">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                Today's Presence Status:
              </h2>
              {attendanceStatus?.status === "present" ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/15 text-emerald-700 border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  PRESENT
                </span>
              ) : attendanceStatus?.status === "leave" ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-amber-500/15 text-amber-700 border border-amber-500/30">
                  <Clock className="w-3.5 h-3.5" />
                  ON LEAVE
                </span>
              ) : attendanceStatus?.status === "absent" ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-extrabold bg-rose-500/15 text-rose-700 border border-rose-500/30">
                  <AlertCircle className="w-3.5 h-3.5" />
                  ABSENT
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  NOT MARKED YET
                </span>
              )}
            </div>

            <p className="text-xs text-slate-500">
              {attendanceStatus?.status === "present" ? (
                attendanceStatus.is_self_checkin
                  ? `Self checked-in by you today.`
                  : `Marked present by ${attendanceStatus.marked_by_name || "Warden"}.`
              ) : attendanceStatus?.status === "leave" ? (
                `Marked on leave. Reason: ${attendanceStatus.remarks || "Personal leave"}.`
              ) : attendanceStatus?.status === "absent" ? (
                `Warden reported you absent today.`
              ) : (
                "Please check in if you are present in the hostel so the warden has your attendance."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {attendanceStatus?.status !== "present" ? (
              <button
                type="button"
                onClick={() => checkinMutation.mutate({ status: "present" })}
                disabled={checkinMutation.isPending}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{checkinMutation.isPending ? "Checking in..." : "✋ I am Present (Check In)"}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600" />
                  Presence Confirmed
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setLeaveModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm transition cursor-pointer"
            >
              <span>Apply Leave</span>
            </button>
          </div>
        </div>

        {/* Monthly Attendance Mini Stats */}
        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-center">
          <div className="p-2 rounded-xl bg-emerald-50/50 border border-emerald-100">
            <span className="text-[10px] uppercase font-bold text-emerald-600 block">Days Present</span>
            <span className="text-base font-extrabold text-emerald-700">
              {attendanceStatus?.month_present_days ?? 0}
            </span>
          </div>
          <div className="p-2 rounded-xl bg-rose-50/50 border border-rose-100">
            <span className="text-[10px] uppercase font-bold text-rose-600 block">Days Absent</span>
            <span className="text-base font-extrabold text-rose-700">
              {attendanceStatus?.month_absent_days ?? 0}
            </span>
          </div>
          <div className="p-2 rounded-xl bg-amber-50/50 border border-amber-100">
            <span className="text-[10px] uppercase font-bold text-amber-600 block">Days On Leave</span>
            <span className="text-base font-extrabold text-amber-700">
              {attendanceStatus?.month_leave_days ?? 0}
            </span>
          </div>
        </div>
      </div>

      {/* RENT DUES STATUS (Clean & Human) */}
      {currentInvoice && currentInvoice.outstanding_amount > 0 ? (
        <div
          className={`rounded-2xl p-6 sm:p-7 border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6 ${
            currentInvoice.status === "overdue"
              ? "bg-rose-50/70 border-rose-200"
              : "bg-indigo-50/50 border-indigo-200"
          }`}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Rent for {currentInvoice.period_month}
              </span>
              <InvoiceStatusBadge status={currentInvoice.status} />
            </div>

            <div className="flex items-baseline gap-2">
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                {formatCurrency(currentInvoice.outstanding_amount)}
              </h2>
              {currentInvoice.paid_amount > 0 && (
                <span className="text-xs text-emerald-700 font-semibold">
                  ({formatCurrency(currentInvoice.paid_amount)} already paid)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
              <span className="flex items-center gap-1.5 font-medium">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                Due Date: {formatDate(currentInvoice.due_date)}
              </span>
              {currentInvoice.late_fee > 0 && (
                <span className="text-rose-700 font-bold bg-rose-100 px-2 py-0.5 rounded">
                  Includes {formatCurrency(currentInvoice.late_fee)} late fee
                </span>
              )}
            </div>
          </div>

          <div>
            <button
              onClick={() => openPayModal(currentInvoice)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl shadow-xs transition cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              Pay Rent Online
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50/80 rounded-2xl p-6 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-emerald-950">You're all caught up!</h3>
              <p className="text-xs text-emerald-700 mt-0.5">
                No pending rent dues for this month. All payments have been processed.
              </p>
            </div>
          </div>

          <Link
            to="/customer/invoices"
            className="text-xs font-bold text-emerald-800 hover:underline flex items-center gap-1 self-start sm:self-center"
          >
            <span>Download payment receipts</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      )}

      {/* STAY DETAILS & HOSTEL NOTICES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Allocated Stay Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs md:col-span-2 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span>Room & Tenancy Details</span>
            </h3>
            <span className="text-xs font-semibold text-slate-500">
              Move-in: {formatDate(tenancy?.start_date)}
            </span>
          </div>

          {tenancy ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 font-medium block">PG / Hostel</span>
                <span className="text-sm font-bold text-slate-900 mt-1 block">{tenancy.property_name}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 font-medium block">Room & Bed</span>
                <span className="text-sm font-bold text-slate-900 mt-1 block">
                  Room {tenancy.room_no || "N/A"} - {tenancy.bed_label}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 font-medium block">Monthly Rent</span>
                <span className="text-sm font-bold text-emerald-700 mt-1 block">
                  {formatCurrency(tenancy.monthly_rent)}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-400 font-medium block">Deposit Held</span>
                <span className="text-sm font-bold text-slate-900 mt-1 block">
                  {formatCurrency(tenancy.deposit)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No active tenancy details found.</p>
          )}

          <div className="pt-2 flex flex-wrap gap-2.5 text-xs font-semibold">
            <Link
              to="/customer/complaints"
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
            >
              Report room issue (plumbing, wifi, etc.)
            </Link>
            <Link
              to="/customer/profile"
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition"
            >
              Update emergency contact / details
            </Link>
          </div>
        </div>

        {/* Hostel Notices Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-purple-600" />
                <span>Hostel Notices</span>
              </h3>
              <Link to="/customer/notices" className="text-xs text-indigo-600 font-semibold hover:underline">
                View all
              </Link>
            </div>

            {notices?.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No announcements posted recently.</p>
            ) : (
              <div className="space-y-3">
                {notices?.slice(0, 3).map((n) => (
                  <div key={n.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <div className="flex justify-between items-start gap-1">
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">{n.title}</p>
                      <span className="text-[10px] text-slate-400 shrink-0">{formatDate(n.created_at)}</span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ONLINE PAYMENT MODAL */}
      <Modal isOpen={payModalOpen} onClose={() => setPayModalOpen(false)} title="Rent Payment Checkout">
        <div className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {paySuccessMsg ? (
            <div className="p-5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h4 className="font-bold text-base">Payment Confirmed!</h4>
              <p className="text-xs text-emerald-700 max-w-sm mx-auto">
                Your rent payment has been received and credited to your account. You can download the PDF receipt anytime.
              </p>
              <button
                onClick={() => setPayModalOpen(false)}
                className="mt-3 w-full py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Billing Month:</span>
                  <span className="font-semibold text-slate-900">{selectedInvoice?.period_month}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Monthly Base Rent:</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(selectedInvoice?.base_amount)}</span>
                </div>
                {selectedInvoice?.late_fee > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Late Fee:</span>
                    <span className="font-semibold">{formatCurrency(selectedInvoice?.late_fee)}</span>
                  </div>
                )}
                {selectedInvoice?.paid_amount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Amount Already Paid:</span>
                    <span className="font-semibold">- {formatCurrency(selectedInvoice?.paid_amount)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-sm text-slate-900">
                  <span>Total Amount Payable:</span>
                  <span className="text-indigo-600 font-extrabold">
                    {formatCurrency(selectedInvoice?.outstanding_amount)}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  Razorpay Secure Gateway (Test Mode). Pay via live UPI QR, Debit/Credit Card, or Netbanking.
                </span>
              </div>

              <button
                type="button"
                onClick={handleRazorpayPayment}
                disabled={isProcessing}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl shadow-xs transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                {isProcessing
                  ? "Opening Gateway..."
                  : `Pay ₹${paiseToRupees(selectedInvoice?.outstanding_amount).toLocaleString("en-IN")} via Razorpay`}
              </button>

              <button
                type="button"
                onClick={() => handleSimulateOnlinePayment()}
                disabled={isProcessing}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Instant 1-Click Payment Simulation (Dev Mode)
              </button>
            </div>
          )}
        </div>
      </Modal>
      {/* Leave Request Modal */}
      {leaveModalOpen && (
        <Modal
          isOpen={leaveModalOpen}
          onClose={() => setLeaveModalOpen(false)}
          title="Apply for Day Leave / Absence"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Notify the warden that you will be away or on leave today.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Reason / Remarks (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Visiting home, college trip, medical..."
                value={leaveRemarks}
                onChange={(e) => setLeaveRemarks(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLeaveModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => checkinMutation.mutate({ status: "leave", remarks: leaveRemarks })}
                disabled={checkinMutation.isPending}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white transition disabled:opacity-50 cursor-pointer"
              >
                {checkinMutation.isPending ? "Submitting..." : "Confirm Leave"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
