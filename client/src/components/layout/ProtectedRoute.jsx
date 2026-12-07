import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { DotGridWaveLoader } from "../common/DotGridWaveLoader";

export function ProtectedRoute({ children, allowedRoles = [] }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <DotGridWaveLoader
        fullscreen
        message="Verifying secure access..."
        submessage="Authenticating console permissions"
      />
    );
  }

  if (!isAuthenticated) {
    const isOwnerRoute = location.pathname.startsWith("/owner");
    const isWardenRoute = location.pathname.startsWith("/warden");
    const isCustomerRoute =
      location.pathname.startsWith("/customer") || location.pathname.startsWith("/tenant");
    const roleParam = isOwnerRoute ? "?role=owner" : isWardenRoute ? "?role=warden" : isCustomerRoute ? "?role=customer" : "";
    return <Navigate to={`/login${roleParam}`} state={{ from: location }} replace />;
  }

  // Force password change on first login
  if (user?.must_change_password && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  // Roles: 1. Owner, 2. Warden/Staff, 3. Customer/Tenant
  const rawRole = (user?.role || "").trim().toLowerCase();
  const userRole =
    rawRole === "tenant" || rawRole === "customer"
      ? "customer"
      : rawRole === "warden" || rawRole === "staff"
      ? "warden"
      : rawRole;

  const normalizedAllowed = allowedRoles.map((r) => {
    const lr = (r || "").trim().toLowerCase();
    if (lr === "tenant" || lr === "customer") return "customer";
    if (lr === "warden" || lr === "staff") return "warden";
    return lr;
  });

  if (allowedRoles.length > 0 && !normalizedAllowed.includes(userRole)) {
    if (userRole === "owner") return <Navigate to="/owner/dashboard" replace />;
    if (userRole === "warden") return <Navigate to="/warden/dashboard" replace />;
    if (userRole === "customer") return <Navigate to="/customer/home" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}
