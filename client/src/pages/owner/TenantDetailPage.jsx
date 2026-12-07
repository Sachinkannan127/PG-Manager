import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  User,
  Phone,
  Mail,
  Shield,
  ArrowLeft,
  Calendar,
  IndianRupee,
  Building2,
  BedDouble,
  LogOut,
  KeyRound,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api from "../../api/client";
import { formatCurrency, paiseToRupees, rupeesToPaise } from "../../utils/currency";
import { formatDate } from "../../utils/date";
import { Modal } from "../../components/common/Modal";
import { DetailSkeleton } from "../../components/common/LoadingSkeleton";

export function TenantDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();

  const [moveOutModalOpen, setMoveOutModalOpen] = useState(false);
  const [moveOutForm, setMoveOutForm] = useState({
    end_date: new Date().toISOString().slice(0, 10),
    damages_rupees: 0,
    settlement_notes: "",
  });
  const [moveOutResult, setMoveOutResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetResult, setResetResult] = useState(null);
  const [resetError, setResetError] = useState("");

  const { data: tenantDetail, isLoading } = useQuery({
    queryKey: ["tenant-detail", id],
    queryFn: async () => {
      const res = await api.get(`/tenants/${id}`);
      return res.data;
    },
  });

  const moveOutMutation = useMutation({
    mutationFn: async (payload) => {
      const activeTenancyId = tenantDetail?.active_tenancy?.id;
      return await api.put(`/tenancies/${activeTenancyId}/end`, payload);
    },
    onSuccess: (res) => {
      setMoveOutResult(res.data);
      queryClient.invalidateQueries({ queryKey: ["tenant-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to process move out");
    },
  });

  const resetCredentialsMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/tenants/${id}/reset-credentials`);
      return res.data;
    },
    onSuccess: (data) => {
      setResetResult(data);
      queryClient.invalidateQueries({ queryKey: ["tenant-detail", id] });
    },
    onError: (err) => {
      setResetError(err.response?.data?.error || "Failed to recreate credentials");
    },
  });

  const handleResetCredentials = () => {
    setResetResult(null);
    setResetError("");
    setResetModalOpen(true);
    resetCredentialsMutation.mutate();
  };

  const handleMoveOutSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    moveOutMutation.mutate({
      end_date: new Date(moveOutForm.end_date).toISOString(),
      damages_amount: rupeesToPaise(moveOutForm.damages_rupees),
      settlement_notes: moveOutForm.settlement_notes.trim(),
    });
  };

  if (isLoading) {
    return <DetailSkeleton />;
  }

  const { user: profile, active_tenancy: activeTenancy, past_tenancies: pastTenancies } =
    tenantDetail || {};

  return (
    <div className="space-y-6">
      {/* Back button */}
      <div>
        <Link
          to="/owner/tenants"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Tenants List
        </Link>
      </div>

      {/* Header Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-xl">
              {profile?.name?.charAt(0) || "T"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-900">{profile?.name}</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {activeTenancy ? "Active Resident" : "Former Resident"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1">
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {profile?.email}
                </span>
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  {profile?.phone}
                </span>
                {profile?.emergency_contact && (
                  <span className="flex items-center gap-1 text-amber-700">
                    <Shield className="w-3.5 h-3.5 text-amber-500" />
                    Emergency: {profile.emergency_contact}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleResetCredentials}
              disabled={resetCredentialsMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-xl border border-indigo-200 transition cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-indigo-600" />
              <span>Recreate Credentials</span>
            </button>

            {activeTenancy && (
              <button
                onClick={() => {
                  setMoveOutResult(null);
                  setErrorMsg("");
                  setMoveOutModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-xl border border-rose-200 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-rose-500" />
                Process Move-Out & Settlement
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Active Tenancy Card */}
      {activeTenancy ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              Current Stay & Tenancy Terms
            </h3>
            <span className="text-xs text-slate-400">Tenancy ID: {activeTenancy.id}</span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-5">
            <div className="p-3.5 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium block">Allocated Bed</span>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                Room {activeTenancy.room_no || "N/A"} - {activeTenancy.bed_label}
              </p>
              <span className="text-xs text-slate-400">{activeTenancy.property_name}</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium block">Monthly Rent</span>
              <p className="text-base font-bold text-emerald-600 mt-0.5">
                {formatCurrency(activeTenancy.monthly_rent)}
              </p>
              <span className="text-xs text-slate-400">Due on {activeTenancy.due_day}th of month</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium block">Security Deposit</span>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                {formatCurrency(activeTenancy.deposit)}
              </p>
              <span className="text-xs text-slate-400">Held as deposit</span>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-xl">
              <span className="text-xs text-slate-500 font-medium block">Move-in Date</span>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                {formatDate(activeTenancy.start_date)}
              </p>
              <span className="text-xs text-slate-400">Active resident</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <p className="text-sm font-semibold text-slate-600">No active tenancy</p>
          <p className="text-xs text-slate-400 mt-1">This user does not currently occupy any bed.</p>
        </div>
      )}

      {/* Tenancy History */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-4">Tenancy History</h3>
        {pastTenancies?.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No past tenancies recorded for this user.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Property</th>
                  <th className="py-2.5 px-3">Room / Bed</th>
                  <th className="py-2.5 px-3">Period</th>
                  <th className="py-2.5 px-3">Deposit Settlement</th>
                  <th className="py-2.5 px-3">Settlement Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {pastTenancies?.map((pt) => (
                  <tr key={pt.id}>
                    <td className="py-3 px-3 font-medium text-slate-900">{pt.property_name}</td>
                    <td className="py-3 px-3 text-slate-600">
                      Room {pt.room_no || "N/A"} - {pt.bed_label}
                    </td>
                    <td className="py-3 px-3 text-slate-600 text-xs">
                      {formatDate(pt.start_date)} &rarr; {formatDate(pt.end_date)}
                    </td>
                    <td className="py-3 px-3 font-semibold">
                      {pt.deposit_settlement_amount !== null ? (
                        <span
                          className={
                            pt.deposit_settlement_amount >= 0 ? "text-emerald-600" : "text-rose-600"
                          }
                        >
                          {pt.deposit_settlement_amount >= 0 ? "Refund: " : "Due: "}
                          {formatCurrency(Math.abs(pt.deposit_settlement_amount))}
                        </span>
                      ) : (
                        "N/A"
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500">{pt.settlement_notes || "N/A"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Move Out Modal */}
      <Modal
        isOpen={moveOutModalOpen}
        onClose={() => setMoveOutModalOpen(false)}
        title="Process Move-Out & Deposit Settlement"
      >
        {moveOutResult ? (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Tenancy ended & bed marked vacant!
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-emerald-200">
                <span>Original Deposit:</span>
                <span className="font-semibold text-right">
                  {formatCurrency(moveOutResult.deposit_original)}
                </span>
                <span>Unpaid Rent Dues:</span>
                <span className="font-semibold text-rose-600 text-right">
                  - {formatCurrency(moveOutResult.unpaid_dues)}
                </span>
                <span>Damages Deducted:</span>
                <span className="font-semibold text-rose-600 text-right">
                  - {formatCurrency(moveOutResult.damages)}
                </span>
                <span className="font-bold text-slate-900 pt-1 border-t border-emerald-300">
                  {moveOutResult.refund_or_due_amount >= 0 ? "Refund to Tenant:" : "Tenant Owes:"}
                </span>
                <span className="font-bold text-right pt-1 border-t border-emerald-300 text-sm">
                  {formatCurrency(Math.abs(moveOutResult.refund_or_due_amount))}
                </span>
              </div>
            </div>
            <button
              onClick={() => setMoveOutModalOpen(false)}
              className="w-full py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleMoveOutSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Move-Out End Date
              </label>
              <input
                type="date"
                required
                value={moveOutForm.end_date}
                onChange={(e) => setMoveOutForm({ ...moveOutForm, end_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Damages / Deductions (₹)
              </label>
              <input
                type="number"
                min={0}
                required
                value={moveOutForm.damages_rupees}
                onChange={(e) => setMoveOutForm({ ...moveOutForm, damages_rupees: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Settlement Notes / Remarks
              </label>
              <textarea
                rows={3}
                value={moveOutForm.settlement_notes}
                onChange={(e) => setMoveOutForm({ ...moveOutForm, settlement_notes: e.target.value })}
                placeholder="e.g. Wall repainting cost ₹1,500, deep cleaning fee ₹500"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span>
                Ending this tenancy will automatically calculate final dues, deduct damages, generate the final prorated invoice if mid-month, and return the bed to vacant status.
              </span>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMoveOutModalOpen(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={moveOutMutation.isPending}
                className="px-4 py-2 bg-rose-600 text-white text-sm font-semibold rounded-lg hover:bg-rose-700 disabled:opacity-50"
              >
                {moveOutMutation.isPending ? "Processing..." : "Confirm Move-Out"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Recreate Credentials Result Modal */}
      {resetModalOpen && (
        <Modal
          isOpen={resetModalOpen}
          onClose={() => setResetModalOpen(false)}
          title="Customer Account Credentials Recreated"
        >
          <div className="space-y-4">
            {resetCredentialsMutation.isPending ? (
              <div className="py-8 text-center text-xs text-slate-500">Generating fresh temporary password...</div>
            ) : resetError ? (
              <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-200">{resetError}</div>
            ) : resetResult ? (
              <div className="space-y-3">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    Customer Account Credentials Reset!
                  </div>
                  <p className="text-xs">
                    Customer: <span className="font-semibold">{resetResult.tenant_name}</span> ({resetResult.tenant_email})
                  </p>
                  <div className="mt-2 pt-2 border-t border-emerald-200">
                    <span className="text-xs font-semibold block text-emerald-800">
                      Fresh Temporary Password:
                    </span>
                    <div className="mt-1 p-2.5 bg-white border border-emerald-300 rounded-lg font-mono text-base font-bold text-emerald-900 select-all">
                      {resetResult.temporary_password}
                    </div>
                    <p className="text-[11px] text-emerald-700 mt-1">
                      Share this temporary password with the resident. They will be prompted to set their permanent password when signing in.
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
            ) : null}
          </div>
        </Modal>
      )}
    </div>
  );
}

