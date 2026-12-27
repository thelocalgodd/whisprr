import axios, { AxiosError } from "axios";
import type { CrisisResponse } from "@/lib/api";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api",
  timeout: 30000,
});

/** An API failure with a message that a page can show. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** Set when the server refused a text that has a crisis phrase. */
    readonly crisis?: CrisisResponse
  ) {
    super(message);
    this.name = "ApiError";
  }
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string; crisis?: CrisisResponse }>) => {
    if (!error.response) {
      return Promise.reject(
        new ApiError("Network error. Check your connection and try again.")
      );
    }
    const { status, data } = error.response;
    const hadToken = Boolean(error.config?.headers.Authorization);

    // The session ended. A wrong password at sign-in has no token.
    if (status === 401 && hadToken) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.assign("/login");
    }
    return Promise.reject(
      new ApiError(
        data?.error || `The request failed (${status})`,
        status,
        data?.crisis
      )
    );
  }
);

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default api;
