import { expect, it } from "vitest";
import { publicPageView } from "../lib/analytics";

const origin = "https://topos-orpin.vercel.app";
const view = (url: string) => publicPageView({ type: "pageview", url }, origin);

it("counts public pages without sending query parameters or record IDs", () => {
  expect(view(origin + "/?utm_source=test")).toEqual({
    type: "pageview",
    url: origin + "/",
  });
  expect(view("/research/analysis?code=private#study/local-id")).toEqual({
    type: "pageview",
    url: origin + "/research/analysis",
  });
  expect(view("/lab/topology#persistence")?.url).toBe(origin + "/lab/topology");
});

it("drops unknown paths, outside origins and custom events", () => {
  expect(view("/research/studies/private")).toBeNull();
  expect(view("https://example.org/about")).toBeNull();
  expect(publicPageView({ type: "event", url: origin }, origin)).toBeNull();
});
