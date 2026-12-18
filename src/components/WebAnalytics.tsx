"use client";

import { Analytics, type BeforeSend } from "@vercel/analytics/next";
import { publicPageView } from "@/lib/analytics";

const beforeSend: BeforeSend = (event) =>
  publicPageView(event, window.location.origin);

export function WebAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}
