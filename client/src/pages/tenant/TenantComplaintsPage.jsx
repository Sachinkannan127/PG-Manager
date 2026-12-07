import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquareWarning,
  Plus,
  Send,
  RotateCcw,
  Image as ImageIcon,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api from "../../api/client";
import { formatDateTime } from "../../utils/date";
import { ComplaintStatusBadge, PriorityBadge } from "../../components/common/StatusBadge";
import { Modal } from "../../components/common/Modal";
import { EmptyState } from "../../components/common/EmptyState";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";

export function TenantComplaintsPage() {
  const queryClient = useQueryClient();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState(null);

  // New complaint form state
  const [category, setCategory] = useState("Plumbing");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [photoFiles, setPhotoFiles] = useState([]);
  const [uploadedUrls, setUploadedUrls] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Detail modal state
  const [newComment, setNewComment] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [showReopenBox, setShowReopenBox] = useState(false);

  const { data: complaints, isLoading } = useQuery({
    queryKey: ["my-complaints"],
    queryFn: async () => {
      const res = await api.get("/complaints");
      return res.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload) => {
      return await api.post("/complaints", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-complaints"] });
      setCreateModalOpen(false);
      resetForm();
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to submit request");
    },
  });

  const commentMutation = useMutation({
    mutationFn: async ({ complaintId, message }) => {
      return await api.post(`/complaints/${complaintId}/comments`, { message });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["my-complaints"] });
      setSelectedComplaint(res.data);
      setNewComment("");
    },
  });

  const reopenMutation = useMutation({
    mutationFn: async ({ complaintId, message }) => {
      return await api.post(`/complaints/${complaintId}/reopen`, { message });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["my-complaints"] });
      setSelectedComplaint(res.data);
      setShowReopenBox(false);
      setReopenReason("");
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to reopen complaint");
    },
  });

  const resetForm = () => {
    setCategory("Plumbing");
    setTitle("");
    setDescription("");
    setPriority("medium");
    setPhotoFiles([]);
    setUploadedUrls([]);
    setErrorMsg("");
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files).slice(0, 3);
    if (!files.length) return;

    setIsUploading(true);
    const urls = [];
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await api.post("/complaints/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        urls.push(res.data.url);
      }
      setUploadedUrls(urls);
    } catch {
      alert("Failed to upload photo. Max 5MB allowed (images/PDF).");
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    createMutation.mutate({
      category,
      title: title.trim(),
      description: description.trim(),
      priority,
      photos: uploadedUrls,
    });
  };

  const handleSendComment = (e) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedComplaint) return;
    commentMutation.mutate({
      complaintId: selectedComplaint.id,
      message: newComment.trim(),
    });
  };

  const handleReopenSubmit = (e) => {
    e.preventDefault();
    if (!reopenReason.trim() || !selectedComplaint) return;
    reopenMutation.mutate({
      complaintId: selectedComplaint.id,
      message: reopenReason.trim(),
    });
  };

  // Can reopen if status == 'resolved' and within 48h
  const canReopen = (comp) => {
    if (comp.status !== "resolved" || !comp.resolved_at) return false;
    const resolvedTime = new Date(comp.resolved_at).getTime();
    const now = Date.now();
    const hoursSince = (now - resolvedTime) / (1000 * 60 * 60);
    return hoursSince <= 48;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Maintenance Requests</h2>
          <p className="text-sm text-slate-500">
            Report issues in your room or common spaces and track repair progress.
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setCreateModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          Raise Request
        </button>
      </div>

      {isLoading ? (
        <CardSkeleton count={3} />
      ) : complaints?.length === 0 ? (
        <EmptyState
          title="No complaints filed"
          description="If you notice any plumbing, electrical, or WiFi issues, report them here."
          actionText="Raise Maintenance Request"
          onAction={() => {
            resetForm();
            setCreateModalOpen(true);
          }}
          icon={MessageSquareWarning}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {complaints?.map((c) => (
            <div
              key={c.id}
              onClick={() => {
                setSelectedComplaint(c);
                setShowReopenBox(false);
                setErrorMsg("");
                setDetailModalOpen(true);
              }}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 hover:border-indigo-300 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {c.category}
                  </span>
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={c.priority} />
                    <ComplaintStatusBadge status={c.status} />
                  </div>
                </div>

                <h3 className="text-base font-bold text-slate-900">{c.title}</h3>
                <p className="text-xs text-slate-600 line-clamp-2">{c.description}</p>
              </div>

              <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                <span>{c.comments?.length || 0} activity logs</span>
                <span>{formatDateTime(c.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Raise Request Modal */}
      <Modal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Raise Maintenance Request">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="Plumbing">Plumbing</option>
                <option value="Electrical">Electrical</option>
                <option value="WiFi">WiFi / Internet</option>
                <option value="Cleaning">Cleaning / Hygiene</option>
                <option value="Noise">Noise Disturbance</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Issue Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Geyser not heating properly"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Detailed Description
            </label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue, location, or symptoms..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Attach Photos (Up to 3, max 5MB each)
            </label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoUpload}
              className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
            />
            {isUploading && <p className="text-xs text-indigo-600 mt-1">Uploading photos...</p>}
            {uploadedUrls.length > 0 && (
              <p className="text-xs text-emerald-600 mt-1">
                {uploadedUrls.length} photo(s) uploaded successfully!
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || isUploading}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {createMutation.isPending ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Complaint Detail Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={selectedComplaint ? `Request: ${selectedComplaint.title}` : ""}
        maxWidth="max-w-2xl"
      >
        {selectedComplaint && (
          <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            {/* Status Header */}
            <div className="p-4 bg-slate-50 rounded-xl space-y-2 border border-slate-200/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {selectedComplaint.category}
                </span>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={selectedComplaint.priority} />
                  <ComplaintStatusBadge status={selectedComplaint.status} />
                </div>
              </div>
              <p className="text-sm text-slate-800 whitespace-pre-wrap">{selectedComplaint.description}</p>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-xs text-slate-400">
                <span>Reviewer: {selectedComplaint.assigned_to_name || "Property Owner"}</span>
                <span>Reported: {formatDateTime(selectedComplaint.created_at)}</span>
              </div>
            </div>

            {/* Reopen banner if resolved within 48h */}
            {canReopen(selectedComplaint) && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-slate-800">
                      Resolved on {formatDateTime(selectedComplaint.resolved_at)}
                    </span>
                  </div>
                  {!showReopenBox && (
                    <button
                      onClick={() => setShowReopenBox(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-semibold rounded-lg transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reopen Issue (48h Window)
                    </button>
                  )}
                </div>

                {showReopenBox && (
                  <form onSubmit={handleReopenSubmit} className="space-y-3 pt-2">
                    <textarea
                      rows={2}
                      required
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder="Explain why the issue is not resolved..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowReopenBox(false)}
                        className="px-3 py-1 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={reopenMutation.isPending}
                        className="px-3 py-1 bg-rose-600 text-white text-xs font-semibold rounded-lg hover:bg-rose-700 disabled:opacity-50"
                      >
                        {reopenMutation.isPending ? "Reopening..." : "Confirm Reopen"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Embedded Comments Log */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Progress & Messages ({selectedComplaint.comments?.length || 0})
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

              {/* Add Comment */}
              <form onSubmit={handleSendComment} className="flex gap-2 pt-2">
                <input
                  type="text"
                  required
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Type a message for the property owner..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
                <button
                  type="submit"
                  disabled={commentMutation.isPending}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition disabled:opacity-50 flex items-center gap-1"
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

