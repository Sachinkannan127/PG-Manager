import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, Plus, Building2, Trash2, Calendar, Megaphone } from "lucide-react";
import api from "../../api/client";
import { formatDateTime } from "../../utils/date";
import { Modal } from "../../components/common/Modal";
import { EmptyState } from "../../components/common/EmptyState";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";

export function NoticesPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const { data: properties } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      return res.data;
    },
  });

  const { data: notices, isLoading } = useQuery({
    queryKey: ["notices"],
    queryFn: async () => {
      const res = await api.get("/notices");
      return res.data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload) => {
      return await api.post("/notices", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notices"] });
      setModalOpen(false);
      setTitle("");
      setBody("");
      setPropertyId("");
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to create notice");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (noticeId) => {
      return await api.delete(`/notices/${noticeId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notices"] });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");
    createMutation.mutate({
      title: title.trim(),
      body: body.trim(),
      property_id: propertyId || null,
    });
  };

  const handleDelete = (id, noticeTitle) => {
    if (confirm(`Are you sure you want to delete notice "${noticeTitle}"?`)) {
      deleteMutation.mutate(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Announcements & Notices</h2>
          <p className="text-sm text-slate-500">
            Post important maintenance updates and community announcements for residents.
          </p>
        </div>
        <button
          onClick={() => {
            setErrorMsg("");
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          Broadcast Notice
        </button>
      </div>

      {isLoading ? (
        <CardSkeleton count={3} />
      ) : notices?.length === 0 ? (
        <EmptyState
          title="No notices published"
          description="Broadcast important updates to one or all of your properties."
          actionText="Create Announcement"
          onAction={() => setModalOpen(true)}
          icon={Bell}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {notices?.map((n) => (
            <div
              key={n.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 flex flex-col justify-between hover:shadow-md transition"
            >
              <div>
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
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
                  <button
                    onClick={() => handleDelete(n.id, n.title)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded-md hover:bg-slate-50 transition"
                    title="Delete Notice"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-3">{n.title}</h3>
                <p className="text-sm text-slate-600 mt-2 whitespace-pre-wrap leading-relaxed">
                  {n.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Post Notice Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Broadcast Announcement / Notice">
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Target Audience / Property
            </label>
            <select
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="">Broadcast to ALL Properties</option>
              {properties?.map((p) => (
                <option key={p.id} value={p.id}>
                  Only for {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Announcement Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Water Tank Cleaning Schedule"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Notice Details
            </label>
            <textarea
              rows={5}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the full message for residents..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {createMutation.isPending ? "Publishing..." : "Publish Notice"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

