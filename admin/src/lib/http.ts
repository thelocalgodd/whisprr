import axios, { AxiosError } from "axios";
import { getToken, signOut } from "./session";

const http = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api",
  timeout: 30000,
});

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string }>) => {
    if (!error.response) {
      return Promise.reject(
        new Error("Network error. Check that the server is running.")
      );
    }
    const { status, data } = error.response;
    // The session ended. A wrong password at sign-in has no token.
    if (status === 401 && error.config?.headers.Authorization) signOut();
    return Promise.reject(
      new Error(data?.error || `The request failed (${status})`)
    );
  }
);

export const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default http;
