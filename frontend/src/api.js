import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("asset-tracker-token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      sessionStorage.removeItem("asset-tracker-token");
      sessionStorage.removeItem("asset-tracker-user");
      window.dispatchEvent(new Event("asset-tracker-session-expired"));
    }
    return Promise.reject(error);
  },
);

export const errorMessage = (error) =>
  error.response?.data?.message || error.response?.data?.title || error.message || "Request failed.";

export default api;
