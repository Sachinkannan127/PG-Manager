import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquareWarning,
  Kanban,
  List as ListIcon,
  UserCheck,
  Clock,
  Send,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
} from "lucide-react";
import api from "../../api/client";
import { formatDateTime } from "../../utils/date";
import { ComplaintStatusBadge, PriorityBadge } from "../../components/common/StatusBadge";
import { Modal } from "../../components/common/Modal";
import { EmptyState } from "../../components/common/EmptyState";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";

const STATUS_COLUMNS = [
  { key: "open", label: "Open", color: "border-rose-300 bg-rose-50/30" },
  { key: "assigned", label: "Assigned", color: "border-purple-300 bg-purple-50/30" },
  { key: "in_progress", label: "In Progress", color: "border-amber-300 bg-amber-50/30" },
  { key: "resolved", label: "Resolved", color: "border-emerald-300 bg-emerald-50/30" },
  { key: "closed", label: "Closed", color: "border-slate-300 bg-slate-50/30" },
];

export function ComplaintsPage() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState("kanban"); // "kanban" | "table"
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  const [commentInput, setCommentInput] = useState("");
  const [statusInput, setStatusInput] = useState("");
  const [statusComment, setStatusComment] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Fetch complaints
  const { data: complaints, isLoading } = useQuery({
    queryKey: ["complaints"],
    queryFn: async () => {
      const res = await api.get("/complaints");
      return res.data;
    },
  });

  // Status update mutation
  const statusMutation = useMutation({
    mutationFn: async ({ complaintId, status, comment }) => {
      return await api.patch(`/complaints/${complaintId}/status`, {
        status,
        comment: comment || null,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["complaints"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setSelectedComplaint(res.data);
      setStatusComment("");
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to update status");
    },
  });

  // Add comment mutation
  const commentMutation = useMutation({
    mutationFn: async ({ complaintId, message }) => {
      return await api.post(`/complaints/${complaintId}/comments`, { message });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["complaints"] });
      setSelectedComplaint(res.data);
      setCommentInput("");
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to add comment");
    },
  });

  const openComplaintModal = (comp) => {
    setSelectedComplaint(comp);
    setStatusInput(comp.status);
    setStatusComment("");
    setErrorMsg("");
    setDetailModalOpen(true);
  };

  const handleAddComment = (e) => {
    e.preventDefault();
    if (!commentInput.trim() || !selectedComplaint) return;
    commentMutation.mutate({
      complaintId: selectedComplaint.id,
      message: commentInput.trim(),
    });
  };

  const handleStatusChange = (e) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    statusMutation.mutate({
      complaintId: selectedComplaint.id,
      status: statusInput,
      comment: statusComment.trim(),
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Maintenance & Complaints</h2>
          <p className="text-sm text-slate-500">
            Track reported issues, update resolution status, and communicate directly with customers.
          </p>
        </div>

        {/* View toggle */}
        <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl shadow-xs">
          <button
            onClick={() => setViewMode("kanban")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === "kanban"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Kanban Board
          </button>
          <button
            onClick={() => setViewMode("table")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === "table"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ListIcon className="w-3.5 h-3.5" />
            Table View
          </button>
        </div>
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : complaints?.length === 0 ? (
        <EmptyState
          title="No complaints reported"
          description="Everything is running smoothly! No resident maintenance issues logged."
          icon={MessageSquareWarning}
        />
      ) : viewMode === "kanban" ? (
        /* Kanban View: Scrollable on mobile, 5-col grid on desktop */
        <div className="flex md:grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 items-start overflow-x-auto pb-4 md:pb-0 scrollbar-none">
          {STATUS_COLUMNS.map((col) => {
            const colComplaints = complaints?.filter((c) => c.status === col.key) || [];
            return (
              <div
                key={col.key}
                className={`bg-slate-100/70 dark:bg-slate-900/60 rounded-2xl p-3.5 border ${col.color} flex flex-col min-w-[260px] md:min-w-0 min-h-[220px] md:min-h-[500px] shrink-0 md:shrink`}
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    {col.label}
                  </h4>
                  <span className="w-5 h-5 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shadow-xs">
                    {colComplaints.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1 overflow-y-auto">
                  {colComplaints.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => openComplaintModal(c)}
                      className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-indigo-300 transition cursor-pointer space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          {c.category}
                        </span>
                        <PriorityBadge priority={c.priority} />
                      </div>
                      <h5 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                        {c.title}
                      </h5>
                      <p className="text-xs text-slate-500 line-clamp-2">{c.description}</p>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                        <span>Room {c.room_no || "N/A"}</span>
                        <span>{c.tenant_name?.split(" ")[0]}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Title & Category</th>
                  <th className="py-3 px-4">Resident / Room</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4">Reported At</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {complaints?.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div>
                        <p className="font-bold text-slate-900">{c.title}</p>
                        <p className="text-xs text-slate-500">{c.category}</p>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-800">{c.tenant_name}</p>
                      <p className="text-xs text-slate-500">Room {c.room_no || "N/A"}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <PriorityBadge priority={c.priority} />
                    </td>
                    <td className="py-3.5 px-4">
                      <ComplaintStatusBadge status={c.status} />
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-slate-600">
                      {c.assigned_to_name || "Unassigned"}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500">
                      {formatDateTime(c.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => openComplaintModal(c)}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Complaint Detail & Workflow Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={selectedComplaint ? `Manage Issue: ${selectedComplaint.title}` : "Complaint"}
        maxWidth="max-w-2xl"
      >
        {selectedComplaint && (
          <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            {/* Overview Details */}
            <div className="p-4 bg-slate-50 rounded-xl space-y-3 text-xs border border-slate-200/80">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Category: {selectedComplaint.category}</span>
                <PriorityBadge priority={selectedComplaint.priority} />
              </div>
              <p className="text-slate-800 text-sm whitespace-pre-wrap">{selectedComplaint.description}</p>
              <div className="pt-2 border-t border-slate-200 flex flex-wrap justify-between text-slate-500">
                <span>Resident: {selectedComplaint.tenant_name} ({selectedComplaint.tenant_phone})</span>
                <span>Room: {selectedComplaint.room_no || "N/A"}</span>
              </div>
            </div>

            {/* Photos */}
            {selectedComplaint.photos?.length > 0 && (
              <div>
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-2">
                  Attached Photos ({selectedComplaint.photos.length})
                </span>
                <div className="flex flex-wrap gap-3">
                  {selectedComplaint.photos.map((photoUrl, idx) => (
                    <a
                      key={idx}
                      href={photoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-24 h-24 rounded-lg overflow-hidden border border-slate-200 hover:opacity-80 transition"
                    >
                      <img src={photoUrl} alt="Complaint attachment" className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Update Status Form */}
            <form onSubmit={handleStatusChange} className="p-4 border border-slate-200 rounded-xl space-y-3 bg-white">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Update Status
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={statusInput}
                  onChange={(e) => setStatusInput(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                >
                  <option value="open">Open</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
                <input
                  type="text"
                  value={statusComment}
                  onChange={(e) => setStatusComment(e.target.value)}
                  placeholder="Optional status change note..."
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={statusMutation.isPending}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50"
                >
                  {statusMutation.isPending ? "Updating..." : "Update Status"}
                </button>
              </div>
            </form>

            {/* Embedded Comments & Audit Log */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Activity Log & Messages ({selectedComplaint.comments?.length || 0})
              </h4>
              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {selectedComplaint.comments?.map((cm, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl text-xs ${
                      cm.is_status_log
                        ? "bg-slate-100 text-slate-600 border border-slate-200/60 font-mono"
                        : "bg-indigo-50/50 text-slate-800 border border-indigo-100"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-900">
                        {cm.user_name} ({cm.user_role})
                      </span>
                      <span className="text-[10px] text-slate-400">{formatDateTime(cm.created_at)}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{cm.message}</p>
                  </div>
                ))}
              </div>

              {/* Add Progress Message */}
              <form onSubmit={handleAddComment} className="flex gap-2 pt-2">
                <input
                  type="text"
                  required
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Type a message or internal update..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
                <button
                  type="submit"
                  disabled={commentMutation.isPending}
                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50 flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

