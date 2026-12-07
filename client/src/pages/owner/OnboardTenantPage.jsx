import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  UserPlus,
  Building2,
  BedDouble,
  User,
  Mail,
  Phone,
  Shield,
  Calendar,
  IndianRupee,
  CheckCircle2,
  KeyRound,
  ArrowRight,
} from "lucide-react";
import api from "../../api/client";
import { formatCurrency, paiseToRupees, rupeesToPaise } from "../../utils/currency";
import { Modal } from "../../components/common/Modal";

export function OnboardTenantPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const isWarden = location.pathname.startsWith("/warden");

  const [selectedPropertyId, setSelectedPropertyId] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [selectedBedId, setSelectedBedId] = useState("");

  const [tenantName, setTenantName] = useState("");
  const [tenantEmail, setTenantEmail] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");

  const [monthlyRentRupees, setMonthlyRentRupees] = useState(10000);
  const [depositRupees, setDepositRupees] = useState(20000);
  const [dueDay, setDueDay] = useState(5);
  const [moveInDate, setMoveInDate] = useState(new Date().toISOString().slice(0, 10));

  const [errorMsg, setErrorMsg] = useState("");
  const [successData, setSuccessData] = useState(null);

  // Fetch properties
  const { data: properties } = useQuery({
    queryKey: ["properties"],
    queryFn: async () => {
      const res = await api.get("/properties");
      if (res.data?.length > 0 && !selectedPropertyId) {
        setSelectedPropertyId(res.data[0].id);
      }
      return res.data;
    },
  });

  // Auto-synchronize property selection
  React.useEffect(() => {
    if (properties && properties.length > 0) {
      if (!selectedPropertyId || !properties.some((p) => p.id === selectedPropertyId)) {
        setSelectedPropertyId(properties[0].id);
      }
    }
  }, [properties, selectedPropertyId]);

  // Fetch rooms for chosen property
  const { data: rooms } = useQuery({
    queryKey: ["rooms", selectedPropertyId],
    queryFn: async () => {
      if (!selectedPropertyId) return [];
      const res = await api.get(`/properties/${selectedPropertyId}/rooms`);
      return res.data;
    },
    enabled: !!selectedPropertyId,
  });

  // Find selected room and vacant beds
  const selectedRoom = rooms?.find((r) => r.id === selectedRoomId);
  const vacantBeds = selectedRoom?.beds?.filter((b) => b.status === "vacant") || [];

  // When room changes, auto-update rent default and bed
  const handleRoomChange = (roomId) => {
    setSelectedRoomId(roomId);
    setSelectedBedId("");
    const r = rooms?.find((rm) => rm.id === roomId);
    if (r) {
      setMonthlyRentRupees(paiseToRupees(r.rent_amount));
      setDepositRupees(paiseToRupees(r.rent_amount) * 2);
    }
  };

  // Auto-synchronize room selection to a room with vacant beds if available
  React.useEffect(() => {
    if (rooms && rooms.length > 0) {
      if (!selectedRoomId || !rooms.some((r) => r.id === selectedRoomId)) {
        const preferredRoom = rooms.find((r) => r.beds?.some((b) => b.status === "vacant")) || rooms[0];
        handleRoomChange(preferredRoom.id);
      }
    }
  }, [rooms, selectedRoomId]);

  // Auto-synchronize vacant bed selection
  React.useEffect(() => {
    if (vacantBeds && vacantBeds.length > 0) {
      if (!selectedBedId || !vacantBeds.some((b) => b.id === selectedBedId)) {
        setSelectedBedId(vacantBeds[0].id);
      }
    }
  }, [vacantBeds, selectedBedId]);

  // Live calculation of proration
  const calculateEstimatedFirstRent = () => {
    try {
      const d = new Date(moveInDate);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const totalDays = new Date(year, month, 0).getDate();
      const day = d.getDate();
      const remainingDays = totalDays - day + 1;
      if (remainingDays >= totalDays) return monthlyRentRupees;
      return Math.round((monthlyRentRupees * remainingDays) / totalDays);
    } catch {
      return monthlyRentRupees;
    }
  };

  const isProrated = () => {
    try {
      const d = new Date(moveInDate);
      return d.getDate() > 1;
    } catch {
      return false;
    }
  };

  const onboardMutation = useMutation({
    mutationFn: async (payload) => {
      return await api.post("/tenancies", payload);
    },
    onSuccess: (res) => {
      setSuccessData(res.data);
      queryClient.invalidateQueries({ queryKey: ["tenants"] });
      queryClient.invalidateQueries({ queryKey: ["rooms"] });
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
    onError: (err) => {
      setErrorMsg(err.response?.data?.error || "Failed to onboard tenant");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!selectedPropertyId || !selectedRoomId || !selectedBedId) {
      setErrorMsg("Please select a Property, Room, and a vacant Bed");
      return;
    }

    onboardMutation.mutate({
      property_id: selectedPropertyId,
      room_id: selectedRoomId,
      bed_id: selectedBedId,
      name: tenantName.trim(),
      email: tenantEmail.trim().toLowerCase(),
      phone: tenantPhone.trim(),
      emergency_contact: emergencyContact.trim() || null,
      monthly_rent: rupeesToPaise(monthlyRentRupees),
      deposit: rupeesToPaise(depositRupees),
      due_day: parseInt(dueDay, 10),
      start_date: new Date(moveInDate).toISOString(),
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Onboard New Tenant</h2>
        <p className="text-sm text-slate-500">
          Allocate a bed, set rental terms, and generate the initial invoice in a single step.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs">
        {errorMsg && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Step 1: Allocation */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-slate-100">
              <Building2 className="w-4 h-4 text-indigo-600" />
              1. Room & Bed Allocation
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Property
                </label>
                <select
                  required
                  value={selectedPropertyId}
                  onChange={(e) => {
                    setSelectedPropertyId(e.target.value);
                    setSelectedRoomId("");
                    setSelectedBedId("");
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                >
                  <option value="">Select Property</option>
                  {properties?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Room
                </label>
                <select
                  required
                  disabled={!selectedPropertyId || !rooms?.length}
                  value={selectedRoomId}
                  onChange={(e) => handleRoomChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden disabled:bg-slate-100"
                >
                  <option value="">Select Room</option>
                  {rooms?.map((r) => (
                    <option key={r.id} value={r.id}>
                      Room {r.room_no} ({r.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Vacant Bed
                </label>
                <select
                  required
                  disabled={!selectedRoomId || !vacantBeds.length}
                  value={selectedBedId}
                  onChange={(e) => setSelectedBedId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden disabled:bg-slate-100"
                >
                  <option value="">
                    {selectedRoomId
                      ? vacantBeds.length
                        ? "Select Vacant Bed"
                        : "No vacant beds"
                      : "Choose Room First"}
                  </option>
                  {vacantBeds.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Step 2: Tenant Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-slate-100">
              <User className="w-4 h-4 text-indigo-600" />
              2. Resident Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={tenantName}
                  onChange={(e) => setTenantName(e.target.value)}
                  placeholder="e.g. Amit Patel"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={tenantEmail}
                  onChange={(e) => setTenantEmail(e.target.value)}
                  placeholder="tenant@example.com"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={tenantPhone}
                  onChange={(e) => setTenantPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Emergency Contact (Optional)
                </label>
                <input
                  type="tel"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="+919876543299"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Terms & Rent */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-slate-100">
              <IndianRupee className="w-4 h-4 text-indigo-600" />
              3. Rental Terms & Move-In Billing
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Monthly Rent (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={monthlyRentRupees}
                  onChange={(e) => setMonthlyRentRupees(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Security Deposit (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={depositRupees}
                  onChange={(e) => setDepositRupees(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Move-In Date
                </label>
                <input
                  type="date"
                  required
                  value={moveInDate}
                  onChange={(e) => setMoveInDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Monthly Due Day (Day of Month)
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  required
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Proration notice box */}
            <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 space-y-1">
              <div className="flex items-center justify-between font-semibold">
                <span>First Month Billed Amount:</span>
                <span className="text-sm font-bold text-indigo-700">
                  ₹{calculateEstimatedFirstRent().toLocaleString("en-IN")}
                </span>
              </div>
              {isProrated() ? (
                <p className="text-indigo-700">
                  * Note: Move-in is mid-month. The first invoice is automatically prorated for the remaining days of this month.
                </p>
              ) : (
                <p className="text-slate-500">Move-in on 1st of month: Standard full monthly rent billed.</p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate("/owner/tenants")}
              className="px-5 py-2.5 border border-slate-300 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={onboardMutation.isPending}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-md transition disabled:opacity-50 flex items-center gap-2"
            >
              {onboardMutation.isPending ? "Onboarding..." : "Complete Onboarding"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {/* Success Modal */}
      <Modal
        isOpen={!!successData}
        onClose={() => {
          setSuccessData(null);
          navigate("/owner/tenants");
        }}
        title="Tenant Onboarded Successfully!"
      >
        <div className="space-y-4">
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              Resident account & tenancy created!
            </div>
            <p className="text-xs">
              Tenant: <span className="font-semibold">{successData?.tenant_name}</span> ({successData?.tenant_email})
            </p>
            <p className="text-xs">
              First Invoice Generated:{" "}
              <span className="font-semibold">
                {formatCurrency(successData?.first_invoice_amount)}
              </span>
            </p>

            {successData?.temporary_password && (
              <div className="mt-3 pt-3 border-t border-emerald-200">
                <span className="text-xs font-semibold block text-emerald-800">
                  Generated Temporary Password:
                </span>
                <div className="mt-1 p-2.5 bg-white border border-emerald-300 rounded-lg font-mono text-base font-bold text-emerald-900 select-all">
                  {successData.temporary_password}
                </div>
                <p className="text-[11px] text-emerald-700 mt-1">
                  Copy and share this temporary password with the tenant. They will be required to change it on their first login.
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => {
                setSuccessData(null);
                navigate(isWarden ? "/warden/payments" : "/owner/tenants");
              }}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition"
            >
              {isWarden ? "Go to Customer Payments & List" : "Go to Tenants List"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

