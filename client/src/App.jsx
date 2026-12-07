import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";

// Layouts & Protected Routes
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { OwnerLayout } from "./components/layout/OwnerLayout";
import { TenantLayout } from "./components/layout/TenantLayout";
import { WardenLayout } from "./components/layout/WardenLayout";

// 1. DEFAULT ENTRYPOINT: Welcome Page
import { WelcomePage } from "./pages/public/WelcomePage";

// 2. AUTHENTICATION: Login Page & Registration
import { LoginPage } from "./pages/auth/LoginPage";
import { RegisterPage } from "./pages/auth/RegisterPage";
import { ChangePasswordPage } from "./pages/auth/ChangePasswordPage";
import { ClerkSignInPage, ClerkSignUpPage } from "./pages/auth/ClerkAuthPage";
import { ClerkProviderWrapper } from "./components/auth/ClerkProviderWrapper";

// 3. HOME PAGES:
// Role 1 (Owner): Dashboard & Operations
import { DashboardPage } from "./pages/owner/DashboardPage";
import { PropertiesPage } from "./pages/owner/PropertiesPage";
import { RoomsBedsPage } from "./pages/owner/RoomsBedsPage";
import { TenantsPage } from "./pages/owner/TenantsPage";
import { TenantDetailPage } from "./pages/owner/TenantDetailPage";
import { OnboardTenantPage } from "./pages/owner/OnboardTenantPage";
import { InvoicesPage } from "./pages/owner/InvoicesPage";
import { ComplaintsPage } from "./pages/owner/ComplaintsPage";
import { NoticesPage } from "./pages/owner/NoticesPage";

// Role 2 (Customer): Resident Hub & Invoices
import { TenantHomePage } from "./pages/tenant/TenantHomePage";
import { TenantInvoicesPage } from "./pages/tenant/TenantInvoicesPage";
import { TenantComplaintsPage } from "./pages/tenant/TenantComplaintsPage";
import { TenantNoticesPage } from "./pages/tenant/TenantNoticesPage";
import { TenantProfilePage } from "./pages/tenant/TenantProfilePage";

// Role 3 (Warden): Attendance, Rooms, Beds & Payment Operations
import { WardenDashboardPage } from "./pages/warden/WardenDashboardPage";
import { WardenAttendancePage } from "./pages/warden/WardenAttendancePage";
import { WardenPaymentsPage } from "./pages/warden/WardenPaymentsPage";

// Global Assistant Support Widget
import { AssistantWidget } from "./components/common/AssistantWidget";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 1000 * 30, // 30 seconds
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <ClerkProviderWrapper>
              <Routes>
                {/* =========================================================
                    STEP 1: DEFAULT PAGE IS ALWAYS THE WELCOME PAGE ("/")
                    ========================================================= */}
                <Route path="/" element={<WelcomePage />} />
                <Route path="/welcome" element={<WelcomePage />} />

                {/* =========================================================
                    STEP 2: LOGIN PAGE ("/login") & REGISTRATION
                    ========================================================= */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/clerk/sign-in/*" element={<ClerkSignInPage />} />
                <Route path="/clerk/sign-up/*" element={<ClerkSignUpPage />} />

                {/* Authenticated Global Utilities */}
                <Route
                  path="/change-password"
                  element={
                    <ProtectedRoute>
                      <ChangePasswordPage />
                    </ProtectedRoute>
                  }
                />

                {/* =========================================================
                    STEP 3: HOME PAGES AFTER AUTHENTICATION
                    ========================================================= */}
                {/* 3A. Owner Home: Operations Dashboard */}
                <Route
                  path="/owner"
                  element={
                    <ProtectedRoute allowedRoles={["owner"]}>
                      <OwnerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<DashboardPage />} />
                  <Route path="properties" element={<PropertiesPage />} />
                  <Route path="rooms" element={<RoomsBedsPage />} />
                  <Route path="tenants" element={<TenantsPage />} />
                  <Route path="tenants/:id" element={<TenantDetailPage />} />
                  <Route path="onboard" element={<OnboardTenantPage />} />
                  <Route path="attendance" element={<WardenAttendancePage readOnly />} />
                  <Route path="invoices" element={<InvoicesPage />} />
                  <Route path="complaints" element={<ComplaintsPage />} />
                  <Route path="notices" element={<NoticesPage />} />
                </Route>

                {/* 3B. Customer Home: Resident Hub */}
                <Route
                  path="/customer"
                  element={
                    <ProtectedRoute allowedRoles={["customer", "tenant"]}>
                      <TenantLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="home" replace />} />
                  <Route path="home" element={<TenantHomePage />} />
                  <Route path="invoices" element={<TenantInvoicesPage />} />
                  <Route path="complaints" element={<TenantComplaintsPage />} />
                  <Route path="notices" element={<TenantNoticesPage />} />
                  <Route path="profile" element={<TenantProfilePage />} />
                </Route>

                {/* 3C. Warden Home: Attendance, Beds & Payments Operations */}
                <Route
                  path="/warden"
                  element={
                    <ProtectedRoute allowedRoles={["warden", "staff"]}>
                      <WardenLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<WardenDashboardPage />} />
                  <Route path="attendance" element={<WardenAttendancePage />} />
                  <Route path="payments" element={<WardenPaymentsPage />} />
                  <Route path="complaints" element={<ComplaintsPage />} />
                  <Route path="properties" element={<PropertiesPage />} />
                  <Route path="rooms" element={<RoomsBedsPage />} />
                  <Route path="onboard" element={<OnboardTenantPage />} />
                </Route>

                {/* Legacy /tenant URL aliases redirect to /customer */}
                <Route path="/tenant/*" element={<Navigate to="/customer" replace />} />

                {/* Catch-all returns to Welcome Page */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>

              {/* Global Floating Assistant Support (Right Corner Circle Emoji) */}
              <AssistantWidget />
            </ClerkProviderWrapper>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
