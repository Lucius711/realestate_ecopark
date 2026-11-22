"use client";

import { API } from "./api";
import { token } from "./auth";

/** Calls the admin API with the stored JWT. Throws Error(message) with the API's (Vietnamese) validation text. */
export async function adminFetch<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${token.get() ?? ""}`, ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new Error("Không kết nối được máy chủ");
  }
  if (res.status === 401) {
    token.set(null); // expired → AdminShell sends the user back to /login
    throw new Error("Phiên đăng nhập đã hết hạn");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const m = data?.message;
    throw new Error(Array.isArray(m) ? m.join("\n") : typeof m === "string" ? m : `Lỗi ${res.status}`);
  }
  return data as T;
}

/** POSTs one file (multipart field "file") to an admin endpoint; throws Error(message) like adminFetch. */
export async function adminUpload<T = unknown>(path: string, file: File, failMsg = "Tải lên thất bại"): Promise<T> {
  const body = new FormData();
  body.append("file", file);
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { method: "POST", headers: { Authorization: `Bearer ${token.get() ?? ""}` }, body });
  } catch {
    throw new Error("Không kết nối được máy chủ");
  }
  if (res.status === 401) {
    token.set(null);
    throw new Error("Phiên đăng nhập đã hết hạn");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const m = data?.message;
    throw new Error(Array.isArray(m) ? m.join("\n") : typeof m === "string" ? m : `${failMsg} (${res.status})`);
  }
  return data as T;
}

/** Uploads an image (or brochure PDF) and returns its public URL to store in the record. */
export async function uploadFile(file: File): Promise<string> {
  return (await adminUpload<{ url: string }>("/admin/uploads", file)).url;
}

/** Downloads a file from an admin endpoint (the JWT can't ride on a plain link) and saves it under `name`. */
export async function adminDownload(path: string, name: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token.get() ?? ""}` } });
  } catch {
    throw new Error("Không kết nối được máy chủ");
  }
  if (res.status === 401) {
    token.set(null);
    throw new Error("Phiên đăng nhập đã hết hạn");
  }
  if (!res.ok) throw new Error(`Tải file thất bại (${res.status})`);
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
