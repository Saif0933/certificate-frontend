"use client";
import axios from "axios";
import { demo, demoRequest } from "./demo";
import { useQuery, QueryClient } from "@tanstack/react-query";
export const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
export const api = axios.create({
  baseURL: "/api",
  headers: { "X-Portal": "1" },
});
let refreshing: Promise<any> | undefined;
api.interceptors.response.use(
  (r) => r,
  async (e) => {
    const c = e.config;
    if (e.response?.status === 401 && !c.url.startsWith("/auth") && !c.tried) {
      c.tried = true;
      if (!document.cookie.includes("portal_session=1")) throw e;
      await (refreshing ??= api
        .post("/auth/refresh")
        .finally(() => (refreshing = undefined)));
      return api(c);
    }
    throw e;
  },
);
export const get = async (url: string) =>
  demo ? demoRequest(url) : (await api.get(url)).data;
export const post = async (url: string, data?: any) =>
  demo ? demoRequest(url, data ?? {}) : (await api.post(url, data)).data;
export const useData = (url: string) =>
  useQuery({
    queryKey: [url],
    queryFn: async () => {
      try {
        return await get(url);
      } catch (error) {
        // Keep the guest dialog mounted while queries refresh after signup.
        if (
          url === "/me" &&
          axios.isAxiosError(error) &&
          error.response?.status === 401
        )
          return null;
        throw error;
      }
    },
    enabled: !!url,
    refetchOnWindowFocus: url.startsWith("/applications"),
    refetchInterval: (query) => {
      if (!url.startsWith("/applications")) return false;
      const data = query.state.data;
      return (Array.isArray(data) ? data : [data]).some(
        (a) =>
          a?.status === "PAID_PENDING_APPROVAL" ||
          (a?.status === "PAYMENT_PENDING" && a.paymentOrder),
      )
        ? 5000
        : false;
    },
  });
export const money = (n: number) =>
  "₹" + (n / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const date = (s: string) =>
  s ? new Date(s).toLocaleString("en-IN") : "—";
export const label = (s: string) =>
  s === "PAID_PENDING_APPROVAL"
    ? "Awaiting approval"
    : s
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/^./, (x) => x.toUpperCase());
export const toast = (detail: string) =>
  window.dispatchEvent(new CustomEvent("notice", { detail }));
export async function run(fn: () => Promise<any>, message = "Saved") {
  try {
    await fn();
    if (message) toast(message);
    await client.invalidateQueries();
  } catch (e: any) {
    toast(e.response?.data?.error || e.message || "Please try again");
  }
}
export function logout() {
  return run(async () => {
    await post("/auth/logout");
    client.clear();
    location.replace("/");
  }, "");
}
export function Load({
  query: q,
  children,
}: {
  query: any;
  children: React.ReactNode;
}) {
  return q.isLoading ? (
    <div
      className="animate-pulse h-24 rounded-xl bg-slate-100"
      aria-label="Loading"
    />
  ) : q.isError ? (
    <p role="alert">
      Unable to load. <button onClick={() => q.refetch()}>Try again</button>
    </p>
  ) : (
    children
  );
}
