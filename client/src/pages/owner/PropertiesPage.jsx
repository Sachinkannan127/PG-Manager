import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Plus, MapPin, IndianRupee, Clock, ShieldCheck, Trash2, Edit3 } from "lucide-react";
import api from "../../api/client";
import { formatCurrency, paiseToRupees, rupeesToPaise } from "../../utils/currency";
import { Modal } from "../../components/common/Modal";
import { EmptyState } from "../../components/common/EmptyState";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";
import { useAuth } from "../../context/AuthContext";

export function PropertiesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProp, setEditingProp] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    city: "",
    late_fee_per_day_rupees: 50,
    grace_days: 5,
    late_fee_cap_rupees: 1000,
  });
  const [errorMsg, setErrorMsg] = useState("");

  const { data: properties, isLoading } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (editingProp) {
        return await api.put(`/properties/${editingProp.id}`, payload);
      }
      return await api.post("/properties", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setModalOpen(false);
      setEditingProp(null);
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to save property");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (propId) => {
      return await api.delete(`/properties/${propId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  const openCreateModal = () => {
    setEditingProp(null);
    setFormData({
      name: "",
      address: "",
      city: "",
      late_fee_per_day_rupees: 50,
      grace_days: 5,
      late_fee_cap_rupees: 1000,
    });
    setErrorMsg("");
    setModalOpen(true);
  };

  const openEditModal = (prop) => {
    setEditingProp(prop);
    setFormData({
      name: prop.name,
      address: prop.address,
      city: prop.city,
      late_fee_per_day_rupees: paiseToRupees(prop.late_fee_per_day),
      grace_days: prop.grace_days,
      late_fee_cap_rupees: prop.late_fee_cap ? paiseToRupees(prop.late_fee_cap) : "",
    });
    setErrorMsg("");
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");

    const payload = {
      name: formData.name.trim(),
      address: formData.address.trim(),
      city: formData.city.trim(),
      late_fee_per_day: rupeesToPaise(formData.late_fee_per_day_rupees),
      grace_days: parseInt(formData.grace_days, 10),
      late_fee_cap: formData.late_fee_cap_rupees ? rupeesToPaise(formData.late_fee_cap_rupees) : null,
    };
    saveMutation.mutate(payload);
  };

  const handleDelete = (propId, propName) => {
    if (confirm(`Are you sure you want to delete "${propName}"? This will also remove its rooms and beds.`)) {
      deleteMutation.mutate(propId);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Properties</h2>
          <p className="text-sm text-slate-500">Manage PG hostels, addresses, and late fee policies.</p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          Add Property
        </button>
      </div>

      {isLoading ? (
        <CardSkeleton count={2} />
      ) : properties?.length === 0 ? (
        <EmptyState
          title="No properties created yet"
          description="Create your first PG property to start adding rooms, beds, and onboarding tenants."
          actionText="Add Property"
          onAction={openCreateModal}
          icon={Building2}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {properties?.map((prop) => (
            <div
              key={prop.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 flex flex-col justify-between hover:shadow-md transition"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{prop.name}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {prop.address}, {prop.city}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(prop)}
                      className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 transition"
                      title="Edit Settings"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {user?.role === "owner" && (
                      <button
                        onClick={() => handleDelete(prop.id, prop.name)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition"
                        title="Delete Property"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Occupancy stats */}
                <div className="grid grid-cols-3 gap-3 mt-6 p-3 bg-slate-50 rounded-xl text-center">
                  <div>
                    <span className="text-xs text-slate-500 font-medium">Total Rooms</span>
                    <p className="text-base font-bold text-slate-900">{prop.total_rooms}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 font-medium">Occupied Beds</span>
                    <p className="text-base font-bold text-indigo-600">{prop.occupied_beds}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 font-medium">Vacant Beds</span>
                    <p className="text-base font-bold text-emerald-600">{prop.vacant_beds}</p>
                  </div>
                </div>

                {/* Policies pill */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-600">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span>Grace: {prop.grace_days} days</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Late fee: {formatCurrency(prop.late_fee_per_day)}/day</span>
                  </div>
                  {prop.late_fee_cap && (
                    <div className="flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Cap: {formatCurrency(prop.late_fee_cap)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Property Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProp ? "Edit Property Settings" : "Add New Property"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Property Name
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Greenfield Luxury PG for Men"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Address
            </label>
            <input
              type="text"
              required
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="e.g. #42, 4th Cross, 5th Block, Koramangala"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              City
            </label>
            <input
              type="text"
              required
              value={formData.city}
              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              placeholder="e.g. Bengaluru"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Grace Period (Days)
              </label>
              <input
                type="number"
                required
                min={0}
                max={30}
                value={formData.grace_days}
                onChange={(e) => setFormData({ ...formData, grace_days: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Late Fee Per Day (₹)
              </label>
              <input
                type="number"
                required
                min={0}
                value={formData.late_fee_per_day_rupees}
                onChange={(e) =>
                  setFormData({ ...formData, late_fee_per_day_rupees: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Late Fee Cap (₹, Optional)
            </label>
            <input
              type="number"
              min={0}
              value={formData.late_fee_cap_rupees}
              onChange={(e) => setFormData({ ...formData, late_fee_cap_rupees: e.target.value })}
              placeholder="Leave empty for uncapped"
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
              disabled={saveMutation.isPending}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {saveMutation.isPending ? "Saving..." : "Save Property"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

