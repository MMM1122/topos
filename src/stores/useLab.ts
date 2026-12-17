import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Config, Result } from "../lib/arena";
export type Entry = {
  id: string;
  kind: string;
  title: string;
  body: string;
  question?: string;
  falsify?: string;
  status?: string;
  tags?: string;
  experiment?: string;
  hypothesis?: string;
  source?: string;
  target?: string;
  links?: { target: string; relation: string }[];
  evidence?: Record<string, string>;
  createdAt?: string;
  relation?: string;
  extra?: Record<string, string>;
  date: string;
  history: Omit<Entry, "history">[];
};
export type Batch = {
  id: string;
  config: Config;
  rows: Result[];
  date: string;
};
type State = {
  zh: boolean;
  reduced: boolean;
  entries: Entry[];
  batches: Batch[];
  reading: Record<string, { status: string; notes: string }>;
  update: (data: Partial<State>) => void;
  save: (entry: Entry) => void;
  batch: (b: Batch) => void;
};
export const useLab = create<State>()(
  persist(
    (set, get) => ({
      zh: false,
      reduced: false,
      entries: [],
      batches: [],
      reading: {},
      update: (data) => set(data),
      save: (entry) => {
        const old = get().entries.find((e) => e.id === entry.id);
        const history = old
          ? [...old.history, { ...old, history: undefined }]
          : [];
        set({
          entries: [
            {
              ...entry,
              createdAt:
                old?.createdAt || old?.date || new Date().toISOString(),
              date: new Date().toISOString(),
              history,
            },
            ...get().entries.filter((e) => e.id !== entry.id),
          ],
        });
      },
      batch: (b) =>
        set({ batches: [b, ...get().batches.filter((x) => x.id !== b.id)] }),
    }),
    {
      name: "topos.v1",
      skipHydration: true,
      storage: {
        getItem: (name) => {
          try {
            return JSON.parse(localStorage.getItem(name) || "null");
          } catch {
            window.dispatchEvent(new Event("topos-storage-error"));
            return null;
          }
        },
        setItem: (name, value) => {
          try {
            localStorage.setItem(name, JSON.stringify(value));
          } catch {
            window.dispatchEvent(new Event("topos-storage-error"));
          }
        },
        removeItem: (name) => localStorage.removeItem(name),
      },
    },
  ),
);
export function useT() {
  const zh = useLab((s) => s.zh);
  return (en: string, cn: string) => (zh ? cn : en);
}
export function createEntry(kind: string, title = "", body = ""): Entry {
  return {
    id: crypto.randomUUID(),
    kind,
    title,
    body,
    date: new Date().toISOString(),
    history: [],
  };
}
export function download(name: string, data: string, type = "text/plain") {
  const url = URL.createObjectURL(
    new Blob([data], { type: type + ";charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.download = name;
  anchor.href = url;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
