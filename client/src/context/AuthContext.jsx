import React, { createContext, useContext, useState, useEffect } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [refreshToken, setRefreshToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem("pg_token");
    const savedRefreshToken = localStorage.getItem("pg_refresh_token");
    const savedUser = localStorage.getItem("pg_user");

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setRefreshToken(savedRefreshToken);
        setUser(JSON.parse(savedUser));

        // Verify token with backend; if access token expired, api client interceptor automatically refreshes
        api
          .get("/auth/me")
          .then((res) => {
            setUser(res.data);
            localStorage.setItem("pg_user", JSON.stringify(res.data));
          })
          .catch(async () => {
            if (savedRefreshToken) {
              try {
                const refreshRes = await api.post("/auth/refresh", {
                  refresh_token: savedRefreshToken,
                });
                const { access_token, refresh_token: newRefToken, user: refreshedUser } = refreshRes.data;
                setAuthSession(access_token, refreshedUser, newRefToken);
                return;
              } catch {
                logout();
              }
            } else {
              logout();
            }
          })
          .finally(() => setIsLoading(false));
      } catch {
        logout();
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }
  }, []);

  const setAuthSession = (newToken, newUser, newRefreshToken = null) => {
    localStorage.setItem("pg_token", newToken);
    localStorage.setItem("pg_user", JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);

    if (newRefreshToken) {
      localStorage.setItem("pg_refresh_token", newRefreshToken);
      setRefreshToken(newRefreshToken);
    }
  };

  const login = async (email, password) => {
    const response = await api.post("/auth/login", { email, password });
    const { access_token, refresh_token: refToken, user: userData } = response.data;

    setAuthSession(access_token, userData, refToken);
    return userData;
  };

  const register = async (name, email, phone, password, role = "owner") => {
    const response = await api.post("/auth/register", {
      name,
      email,
      phone,
      password,
      role,
    });
    const { access_token, refresh_token: refToken, user: userData } = response.data;

    setAuthSession(access_token, userData, refToken);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem("pg_token");
    localStorage.removeItem("pg_refresh_token");
    localStorage.removeItem("pg_user");
    localStorage.removeItem("clerk_preferred_role");
    setToken(null);
    setRefreshToken(null);
    setUser(null);
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem("pg_user", JSON.stringify(updatedUser));
  };

  // Roles: 1. Owner, 2. Warden, 3. Customer
  const value = {
    user,
    token,
    refreshToken,
    isLoading,
    isAuthenticated: !!token && !!user,
    isOwner: user?.role === "owner",
    isWarden: user?.role === "warden" || user?.role === "staff",
    isCustomer: user?.role === "customer" || user?.role === "tenant",
    isTenant: user?.role === "customer" || user?.role === "tenant",
    login,
    register,
    logout,
    updateUser,
    setAuthSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
