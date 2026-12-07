import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor: attach access token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("pg_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response interceptor: automatically refresh access token on 401 using refresh token
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do not attempt refresh on auth endpoints (login, register, refresh)
    const isAuthEndpoint =
      originalRequest?.url?.includes("/auth/login") ||
      originalRequest?.url?.includes("/auth/register") ||
      originalRequest?.url?.includes("/auth/refresh");

    if (error.response && error.response.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = localStorage.getItem("pg_refresh_token");

      if (!refreshToken) {
        // No refresh token available, clear session and redirect to login
        const isAuthRoute =
          window.location.pathname.startsWith("/login") ||
          window.location.pathname.startsWith("/register");
        if (!isAuthRoute) {
          localStorage.removeItem("pg_token");
          localStorage.removeItem("pg_refresh_token");
          localStorage.removeItem("pg_user");
          window.location.href = "/login?session_expired=true";
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // Queue parallel requests until refresh completes
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await axios.post("/api/auth/refresh", {
          refresh_token: refreshToken,
        });

        const { access_token, refresh_token: newRefreshToken, user } = response.data;

        localStorage.setItem("pg_token", access_token);
        if (newRefreshToken) {
          localStorage.setItem("pg_refresh_token", newRefreshToken);
        }
        if (user) {
          localStorage.setItem("pg_user", JSON.stringify(user));
        }

        // Notify waiting requests
        processQueue(null, access_token);
        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        localStorage.removeItem("pg_token");
        localStorage.removeItem("pg_refresh_token");
        localStorage.removeItem("pg_user");

        const isAuthRoute =
          window.location.pathname.startsWith("/login") ||
          window.location.pathname.startsWith("/register");
        if (!isAuthRoute) {
          window.location.href = "/login?session_expired=true";
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
