// IndexedDB keeps bulky simulation data outside the original localStorage notebook.
import { useEffect, useState } from "react";
export type Stored = { id: string; createdAt: string };
export type Bucket = "runs" | "plans" | "sessions" | "reports" | "board";
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("topos-research", 1);
    req.onupgradeneeded = () => {
      for (const name of ["runs", "plans", "sessions", "reports", "board"])
        req.result.createObjectStore(name, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function transaction<T>(
  name: Bucket,
  write: boolean,
  action: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(name, write ? "readwrite" : "readonly");
      const request = action(tx.objectStore(name));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function put<T extends Stored>(name: Bucket, value: T) {
  await transaction(name, true, (s) => s.put(value));
  window.dispatchEvent(new Event("topos:" + name));
}
// Check for colliding IDs and insert in one transaction, including across tabs.
// Imports never replace an existing response, protocol or board post.
export async function appendRecords(groups: Partial<Record<Bucket, Stored[]>>) {
  const names = Object.keys(groups) as Bucket[];
  const db = await open();
  try {
    const count = await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(names, "readwrite");
      let added = 0;
      tx.oncomplete = () => resolve(added);
      tx.onabort = () => reject(tx.error ?? new Error("conflict"));
      for (const name of names) {
        const store = tx.objectStore(name);
        for (const record of groups[name] ?? []) {
          const find = store.get(record.id);
          find.onsuccess = () => {
            if (!find.result) {
              store.add(record);
              added++;
            } else if (JSON.stringify(find.result) !== JSON.stringify(record)) {
              tx.abort();
            }
          };
        }
      }
    });
    for (const name of names) window.dispatchEvent(new Event("topos:" + name));
    return count;
  } finally {
    db.close();
  }
}

export async function removeRecord(name: Bucket, id: string) {
  await transaction(name, true, (s) => s.delete(id));
  window.dispatchEvent(new Event("topos:" + name));
}
export function useRecords<T extends Stored>(name: Bucket) {
  const [rows, set] = useState<T[]>([]);
  useEffect(() => {
    let active = true,
      seq = 0;
    async function load() {
      const token = ++seq;
      try {
        const rows = (await transaction(name, false, (s) => s.getAll())) as T[];
        if (active && token === seq)
          set(rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      } catch {
        window.dispatchEvent(new Event("topos-storage-error"));
      }
    }
    void load();
    window.addEventListener("topos:" + name, load);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("topos:" + name, load);
      window.removeEventListener("focus", load);
    };
  }, [name]);
  return rows;
}
export function stamp() {
  return { id: crypto.randomUUID(), createdAt: new Date().toISOString() };
}
export async function fingerprint(data: unknown) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
