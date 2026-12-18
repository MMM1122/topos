import type { BeforeSendEvent } from "@vercel/analytics/next";
import { labs, research } from "../data/pages";

const pages = new Set([
  "/",
  "/about",
  "/theory",
  ...labs.map(([slug]) => "/lab/" + slug),
  ...research.map(([slug]) => "/research/" + slug),
]);

// Analysis deep links contain local record IDs. Only send public page paths.
export function publicPageView(event: BeforeSendEvent, origin: string) {
  if (event.type !== "pageview") return null;
  const url = new URL(event.url, origin);
  if (url.origin !== origin || !pages.has(url.pathname)) return null;
  return { type: event.type, url: origin + url.pathname };
}
