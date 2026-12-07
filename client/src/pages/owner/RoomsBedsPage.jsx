import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BedDouble, Plus, Building2, Wrench, CheckCircle, UserCheck, Phone, Mail, Calendar } from "lucide-react";
import api from "../../api/client";
import { formatCurrency, rupeesToPaise } from "../../utils/currency";
import { Modal } from "../../components/common/Modal";
import { BedStatusBadge } from "../../components/common/StatusBadge";
import { EmptyState } from "../../components/common/EmptyState";
import { CardSkeleton } from "../../components/common/LoadingSkeleton";

export function RoomsBedsPage() {
  const queryClient = useQueryClient();
  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [bedModalOpen, setBedModalOpen] = useState(false);
  const [selectedBed, setSelectedBed] = useState(null);
  const [bedStatusInput, setBedStatusInput] = useState("vacant");
  const [errorMsg, setErrorMsg] = useState("");

  const [roomForm, setRoomForm] = useState({
    room_no: "",
    floor: 1,
    type: "double",
    rent_amount_rupees: 10000,
    bed_count: 2,
  });

  // Fetch properties
  const { data: properties, isLoading: isPropsLoading } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      if (res.data?.length > 0 && !selectedPropertyId) {
        setSelectedPropertyId(res.data[0].id);
      }
      return res.data;
    },
  });

  React.useEffect(() => {
    if (properties && properties.length > 0) {
      if (!selectedPropertyId || !properties.some((p) => p.id === selectedPropertyId)) {
        setSelectedPropertyId(properties[0].id);
      }
    }
  }, [properties, selectedPropertyId]);

  // Fetch rooms for selected property
  const { data: rooms, isLoading: isRoomsLoading } = useQuery({
    queryKey: ["rooms", selectedPropertyId],
    queryFn: async () => {
      if (!selectedPropertyId) return [];
      const res = await api.get(`/properties/${selectedPropertyId}/rooms`);
      return res.data;
    },
    enabled: !!selectedPropertyId,
  });

  // Create room mutation
  const createRoomMutation = useMutation({
    mutationFn: async (payload) => {
      return await api.post(`/properties/${selectedPropertyId}/rooms`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms", selectedPropertyId] });
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      setRoomModalOpen(false);
      setRoomForm({
        room_no: "",
        floor: 1,
        type: "double",
        rent_amount_rupees: 10000,
        bed_count: 2,
      });
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to create room");
    },
  });

  // Update bed mutation
  const updateBedMutation = useMutation({
    mutationFn: async ({ bedId, status }) => {
      return await api.put(`/beds/${bedId}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rooms", selectedPropertyId] });
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      setBedModalOpen(false);
      setSelectedBed(null);
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to update bed status");
    },
  });

  const handleCreateRoom = (e) => {
    e.preventDefault();
    setErrorMsg("");
    createRoomMutation.mutate({
      room_no: roomForm.room_no.trim(),
      floor: parseInt(roomForm.floor, 10),
      type: roomForm.type,
      rent_amount: rupeesToPaise(roomForm.rent_amount_rupees),
      bed_count: parseInt(roomForm.bed_count, 10),
    });
  };

  const handleBedClick = (bed) => {
    setSelectedBed(bed);
    setBedStatusInput(bed.status);
    setErrorMsg("");
    setBedModalOpen(true);
  };

  const handleUpdateBedStatus = (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!selectedBed) return;
    updateBedMutation.mutate({
      bedId: selectedBed.id,
      status: bedStatusInput,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Property Select */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Rooms & Bed Grid</h2>
          <p className="text-sm text-slate-500">Live visual occupancy map by floor and room number.</p>
        </div>

        <div className="flex items-center gap-3">
          {properties && properties.length > 0 && (
            <select
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-700 shadow-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.city})
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => {
              setErrorMsg("");
              setRoomModalOpen(true);
            }}
            disabled={!selectedPropertyId}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-xs transition disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Add Room
          </button>
        </div>
      </div>

      {/* Bed Legend */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center gap-6 text-xs text-slate-600">
        <span className="font-semibold text-slate-700">Bed Status Legend:</span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span className="font-medium text-slate-700">Vacant (Available for onboarding)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
          <span className="font-medium text-slate-700">Occupied (Tenant Assigned)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span className="font-medium text-slate-700">Maintenance (Offline)</span>
        </div>
      </div>

      {/* Rooms Grid */}
      {isPropsLoading || isRoomsLoading ? (
        <CardSkeleton count={3} />
      ) : !selectedPropertyId ? (
        <EmptyState
          title="No property selected"
          description="Create or select a property first to view rooms."
          icon={Building2}
        />
      ) : rooms?.length === 0 ? (
        <EmptyState
          title="No rooms added yet"
          description="Create rooms and beds for this property to get started."
          actionText="Add Room"
          onAction={() => setRoomModalOpen(true)}
          icon={BedDouble}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {rooms?.map((room) => (
            <div
              key={room.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-black text-slate-900">Room {room.room_no}</span>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-xs font-semibold rounded capitalize">
                      {room.type}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">Floor {room.floor}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Rent / Bed</span>
                  <span className="text-sm font-bold text-slate-800">
                    {formatCurrency(room.rent_amount)}
                  </span>
                </div>
              </div>

              {/* Beds in Room */}
              <div className="mt-4 space-y-2.5">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Beds ({room.beds.length})
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {room.beds.map((bed) => (
                    <div
                      key={bed.id}
                      onClick={() => handleBedClick(bed)}
                      className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                        bed.status === "vacant"
                          ? "bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50"
                          : bed.status === "occupied"
                          ? "bg-indigo-50/50 border-indigo-200 hover:bg-indigo-50"
                          : "bg-amber-50/50 border-amber-200 hover:bg-amber-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <BedDouble
                          className={`w-4 h-4 ${
                            bed.status === "vacant"
                              ? "text-emerald-600"
                              : bed.status === "occupied"
                              ? "text-indigo-600"
                              : "text-amber-600"
                          }`}
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-slate-900">{bed.label}</p>
                            {bed.status === "occupied" && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700">
                                Occupied
                              </span>
                            )}
                          </div>
                          {bed.tenant_name ? (
                            <div className="mt-0.5 space-y-0.5">
                              <p className="text-xs text-indigo-700 font-extrabold flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                                {bed.tenant_name}
                              </p>
                              {bed.tenant_phone && (
                                <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-slate-400" />
                                  {bed.tenant_phone}
                                </p>
                              )}
                            </div>
                          ) : bed.status === "occupied" ? (
                            <p className="text-xs text-amber-600 font-medium">Occupied</p>
                          ) : null}
                        </div>
                      </div>
                      <BedStatusBadge status={bed.status} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Room Modal */}
      <Modal isOpen={roomModalOpen} onClose={() => setRoomModalOpen(false)} title="Add Room">
        <form onSubmit={handleCreateRoom} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Room Number
              </label>
              <input
                type="text"
                required
                value={roomForm.room_no}
                onChange={(e) => setRoomForm({ ...roomForm, room_no: e.target.value })}
                placeholder="e.g. 101"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Floor
              </label>
              <input
                type="number"
                min={0}
                required
                value={roomForm.floor}
                onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Room Type
              </label>
              <select
                value={roomForm.type}
                onChange={(e) => {
                  const t = e.target.value;
                  const autoCount = { single: 1, double: 2, triple: 3, four: 4 }[t] || 2;
                  setRoomForm({ ...roomForm, type: t, bed_count: autoCount });
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="triple">Triple</option>
                <option value="four">Four Sharing</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Number of Beds
              </label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={roomForm.bed_count}
                onChange={(e) => setRoomForm({ ...roomForm, bed_count: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Monthly Rent per Bed (₹)
            </label>
            <input
              type="number"
              min={1}
              required
              value={roomForm.rent_amount_rupees}
              onChange={(e) => setRoomForm({ ...roomForm, rent_amount_rupees: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRoomModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createRoomMutation.isPending}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {createRoomMutation.isPending ? "Creating..." : "Create Room"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Change Bed Status Modal */}
      <Modal
        isOpen={bedModalOpen}
        onClose={() => setBedModalOpen(false)}
        title={`Bed Details - ${selectedBed?.label}`}
      >
        <form onSubmit={handleUpdateBedStatus} className="space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
              {errorMsg}
            </div>
          )}

          {selectedBed?.tenant_name ? (
            <div className="p-4 bg-indigo-50/80 border border-indigo-200 rounded-xl text-xs text-slate-800 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-indigo-100">
                <span className="font-extrabold text-sm text-indigo-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                  {selectedBed.tenant_name}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white uppercase">
                  Active Resident
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Contact Phone</span>
                  <span className="font-bold text-slate-800 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3 text-slate-400" />
                    {selectedBed.tenant_phone || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Email</span>
                  <span className="font-medium text-slate-700 truncate block mt-0.5" title={selectedBed.tenant_email}>
                    {selectedBed.tenant_email || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Monthly Rent</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {formatCurrency(selectedBed.monthly_rent || 0)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Move-In Date</span>
                  <span className="font-medium text-slate-700 block mt-0.5">
                    {selectedBed.start_date ? selectedBed.start_date.slice(0, 10) : "Active"}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 pt-2 border-t border-indigo-100/80">
                Hostel: <strong className="text-slate-700">{properties?.find((p) => p.id === selectedPropertyId)?.name}</strong> · Bed status cannot be manually changed while occupied.
              </p>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Change Bed Status
              </label>
              <select
                value={bedStatusInput}
                onChange={(e) => setBedStatusInput(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              >
                <option value="vacant">Vacant (Available)</option>
                <option value="maintenance">Maintenance (Under repair)</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setBedModalOpen(false)}
              className="px-4 py-2 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
            >
              Close
            </button>
            {!selectedBed?.tenant_name && (
              <button
                type="submit"
                disabled={updateBedMutation.isPending}
                className="px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                {updateBedMutation.isPending ? "Updating..." : "Update Status"}
              </button>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}

