import type { Stored } from "./storage";
import { trainingDefaults, type Training } from "./learning";
export const kinds = ["Proposal", "Review", "Replication", "Decision"];
export type Post = Stored & {
  author: string;
  kind: string;
  body: string;
  parent: string;
  training?: Training;
};
export function checkTraining(data: unknown): Training {
  if (!data || typeof data !== "object") throw Error("format");
  const incoming = data as Record<string, unknown>;
  const limits = {
    seed: [0, 9999],
    episodes: [60, 3000],
    evaluations: [20, 10000],
    exploration: [0, 1],
    budget: [100, 5000],
    fee: [0, 400],
    noise: [0, 1],
    workPenalty: [0, 2],
  };
  const c = { ...trainingDefaults };
  for (const field of Object.keys(limits) as (keyof typeof limits)[]) {
    const x = incoming[field],
      [min, max] = limits[field];
    if (
      typeof x !== "number" ||
      !Number.isFinite(x) ||
      x < min ||
      x > max ||
      (["seed", "episodes", "evaluations", "budget", "fee"].includes(field) &&
        !Number.isInteger(x))
    )
      throw Error("format");
    c[field] = x;
  }
  if (
    typeof incoming.family !== "string" ||
    !["mixed", "variants", "clusters"].includes(incoming.family)
  )
    throw Error("format");
  c.family = incoming.family;
  return c;
}
const uid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function mergeBoard(...groups: Post[][]) {
  const seen = new Map<string, Post>();
  for (const p of groups.flat()) {
    if (
      !p ||
      typeof p.id !== "string" ||
      !uid.test(p.id) ||
      typeof p.createdAt !== "string" ||
      p.createdAt.length > 30 ||
      !Number.isFinite(Date.parse(p.createdAt)) ||
      typeof p.author !== "string" ||
      !p.author.trim() ||
      p.author.length > 36 ||
      typeof p.body !== "string" ||
      !p.body.trim() ||
      p.body.length > 2000 ||
      typeof p.parent !== "string" ||
      (p.parent && !uid.test(p.parent)) ||
      !kinds.includes(p.kind)
    )
      throw Error("format");
    const clean: Post = {
      id: p.id,
      createdAt: p.createdAt,
      author: p.author,
      kind: p.kind,
      body: p.body,
      parent: p.parent,
      ...(p.training ? { training: checkTraining(p.training) } : {}),
    };
    const previous = seen.get(p.id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(clean))
      throw Error("conflict");
    seen.set(p.id, clean);
  }
  const rows = [...seen.values()].sort((a, b) => a.id.localeCompare(b.id));
  if (
    rows.length > 500 ||
    new TextEncoder().encode(JSON.stringify(rows)).length > 700000
  )
    throw Error("size");
  return rows;
}
export function pack(posts: Post[]) {
  return JSON.stringify({ format: "topos-board-v1", posts: mergeBoard(posts) });
}
export function unpack(text: string) {
  if (text.length > 750000) throw Error("size");
  const raw = JSON.parse(text);
  if (raw?.format !== "topos-board-v1" || !Array.isArray(raw.posts))
    throw Error("format");
  return mergeBoard(raw.posts);
}
function encode(text: string) {
  const bytes = new TextEncoder().encode(text);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
export function privateBoard(repo: string, token: string) {
  if (
    !/^[a-z\d-]{1,39}\/[a-z\d_.-]{1,100}$/i.test(repo) ||
    [".", ".."].includes(repo.split("/")[1]) ||
    !token.trim()
  )
    throw Error("credentials");
  const url = "https://api.github.com/repos/" + repo;
  const file = "/contents/topos-board.json";
  async function request(path: string, body?: unknown) {
    const res = await fetch(url + path, {
      method: body ? "PUT" : "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + token.trim(),
        "Content-Type": "application/json",
      },
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(20000),
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 404 && path === file && !body) return null;
    if (!res.ok)
      throw Error([409, 422].includes(res.status) ? "conflict" : "access");
    return await res.json();
  }
  async function verify() {
    const meta = await request("");
    if (
      meta.private !== true ||
      meta.visibility !== "private" ||
      meta.full_name?.toLowerCase() !== repo.toLowerCase()
    )
      throw Error("public");
  }
  return {
    async read() {
      await verify();
      const data = await request(file);
      if (!data) return { sha: "", posts: [] as Post[] };
      if (
        data.encoding !== "base64" ||
        data.type !== "file" ||
        data.size > 750000 ||
        typeof data.sha !== "string" ||
        !data.sha
      )
        throw Error("format");
      const bytes = Uint8Array.from(atob(data.content), (x) => x.charCodeAt(0));
      return {
        sha: data.sha as string,
        posts: unpack(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
      };
    },
    async publish(posts: Post[], sha: string) {
      await verify();
      const data = await request(file, {
        message: "Synchronize TOPOS research board",
        content: encode(pack(posts)),
        ...(sha ? { sha } : {}),
      });
      return data.content.sha as string;
    },
  };
}
