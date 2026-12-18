import type { Stored } from "./storage";
import {
  analysisVersion,
  type Dataset,
  type Findings,
  type Settings,
  type Comparison,
} from "./analysis";
export type Report = Stored & {
  version: string;
  metadata: Omit<Dataset, "values">;
  settings: Settings;
  count: number;
  digest: string;
  results: Findings;
};
export function comparable(a: Report, b: Report) {
  const left = a.metadata,
    right = b.metadata;
  const x = left.seedRange,
    y = right.seedRange;
  if (x && y && x[0] <= y[1] && y[0] <= x[1]) return false;
  return (
    a.digest !== b.digest &&
    left.origin === right.origin &&
    left.metric === right.metric &&
    left.labels[a.settings.ref] === right.labels[b.settings.ref] &&
    left.provenance !== right.provenance &&
    a.results.full.some((row) =>
      b.results.full.some((other) => row.label === other.label),
    )
  );
}
export function snapshot(
  data: Dataset,
  settings: Settings,
  results: Findings,
  digest: string,
) {
  const { values, ...metadata } = data;
  return {
    version: analysisVersion,
    metadata,
    settings,
    count: values.length,
    digest,
    results,
  };
}
export const format = (n: number | null) =>
  n === null ? "—" : String(+n.toPrecision(5));
const clean = (s: string) =>
  s.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}[\]()#<>|!]/g, (x) => "\\" + x);
const tex = (s: string) =>
  s.replace(/[\r\n]+/g, " ").replace(
    /[\\{}$&#_%~^]/g,
    (c) =>
      ({
        "\\": "\\textbackslash{}",
        "~": "\\textasciitilde{}",
        "^": "\\textasciicircum{}",
      })[c] ?? "\\" + c,
  );
export const methodText =
  "Paired differences are candidate minus reference. Each contrast uses its complete pairs. Intervals use the 2.5th and 97.5th percentiles of bootstrap means resampled by unit. Two-sided sign flips use the absolute mean under within-pair exchangeability. Through 15 pairs all signs are enumerated. Larger samples use random signs with a plus-one correction. Holm adjustment covers all planned contrasts per panel. Intervals are marginal. Standardized dz is the mean difference divided by its sample SD.";
export function notes(r: Report) {
  const m = r.metadata;
  return [
    "The analysis assumes independent units. Dependence, optional stopping, post hoc choices and repeated inspection can invalidate inference. With fewer than two complete pairs, only point summaries are available. Very small samples and constant differences can give misleading bootstrap intervals.",
    m.origin === "study"
      ? "Sessions are the units. Repeated participation is not detectable. Hardware, visibility and response timing may influence the results. The plan was locked locally. This report does not imply external registration or ethics clearance."
      : m.origin === "file"
        ? "Imported pairs are user supplied. Sampling and field provenance must be documented separately."
        : "Generated environments measure the specified algorithms. They cannot establish how people reason. Training and repeated tuning may affect generalization.",
    "The split after unit " +
      r.results.cut +
      " is a consistency check within this dataset. It is not an independent external replication. The two blocks are shown only when both have at least two units.",
    "Intervals and p-values do not determine hypothesis status. Report missingness, practical magnitude and contrary evidence.",
  ];
}
export function tables(r: Report): [string, Comparison[]][] {
  return [
    ["All units", r.results.full],
    ["First block", r.results.first],
    ["Second block", r.results.replication],
  ].filter(([, rows]) => rows.length) as [string, Comparison[]][];
}
function fields(c: Comparison) {
  return [
    c.label,
    c.n,
    c.missing,
    ...[
      c.referenceMean,
      c.candidateMean,
      c.mean,
      c.median,
      c.sd,
      c.lo,
      c.hi,
      c.dz,
      c.p,
      c.adjusted,
    ].map(format),
    c.method,
    c.permutations,
  ];
}
const headings = [
  "Contrast",
  "n",
  "Missing",
  "Ref.",
  "Candidate",
  "Mean Δ",
  "Median Δ",
  "SD",
  "CI low",
  "CI high",
  "dz",
  "p",
  "Holm p",
  "Method",
  "Flips",
];
export function reportCSV(r: Report) {
  return [
    ["Block", ...headings].join(","),
    ...tables(r).flatMap(([name, rows]) =>
      rows.map((c) => [name, ...fields(c)].join(",")),
    ),
  ].join("\r\n");
}
export function markdown(r: Report) {
  const { metadata: m, settings: s } = r;
  return [
    "# " + clean(m.name),
    "## Design",
    clean(m.design),
    ...[m.prediction, m.counter].map((p, i) =>
      p
        ? "**" +
          (i ? "Potential counterevidence" : "Prediction") +
          "** — " +
          clean(p)
        : "",
    ),
    "Outcome **" +
      m.metric +
      "** · " +
      r.count +
      " units (" +
      m.unit +
      ") · Reference **" +
      m.labels[s.ref] +
      "** · " +
      (m.failures ?? "—") +
      " recorded failures or timeouts.",
    "## Methods",
    methodText,
    "Resampling seed " +
      s.seed +
      " · " +
      s.draws +
      " bootstrap draws and, when sampled, sign flips.",
    ...tables(r).flatMap(([name, rows]) => [
      "## " + name,
      [headings, headings.map(() => "---"), ...rows.map(fields)]
        .map((row) => "| " + row.join(" | ") + " |")
        .join("\n"),
    ]),
    "## Interpretation limits",
    ...notes(r),
    "## Reproducibility",
    r.createdAt + " · " + r.version + " · " + clean(m.provenance),
    "Input SHA-256 `" + r.digest + "`",
    "Methods — [Paired permutations](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.permutation_test.html) · [Bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html) · [Holm adjustment](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/p.adjust.html)",
  ]
    .filter(Boolean)
    .join("\n\n");
}
export function latex(r: Report) {
  const { metadata: m, settings: s } = r;
  return [
    "% Compile with LuaLaTeX. Set a suitable font for non-Latin text if needed.",
    "\\documentclass{article}",
    "\\usepackage[margin=20mm]{geometry}",
    "\\usepackage{graphicx}",
    "\\begin{document}",
    "\\section*{" + tex(m.name) + "}",
    tex(m.design),
    ...(m.prediction ? [tex("Prediction — " + m.prediction)] : []),
    ...(m.counter ? [tex("Potential counterevidence — " + m.counter)] : []),
    tex(
      "Outcome " +
        m.metric +
        ", reference " +
        m.labels[s.ref] +
        ", " +
        r.count +
        " units. Seed " +
        s.seed +
        ", " +
        s.draws +
        " draws.",
    ),
    methodText,
    ...tables(r).flatMap(([name, rows]) => [
      "\\subsection*{" + name + "}",
      "\\resizebox{\\linewidth}{!}{\\begin{tabular}{lrrrrrr}",
      "Candidate & n & Missing & Mean $\\Delta$ & 95\\% CI & $p$ & Holm $p$ \\\\ \\hline",
      ...rows.map(
        (c) =>
          [
            tex(c.label),
            c.n,
            c.missing,
            format(c.mean),
            "[" + format(c.lo) + ", " + format(c.hi) + "]",
            format(c.p),
            format(c.adjusted),
          ].join(" & ") + " \\\\",
      ),
      "\\end{tabular}}",
    ]),
    "\\section*{Limitations}",
    ...notes(r).map(tex),
    "\\section*{Provenance}",
    tex(r.createdAt + " " + r.version + " " + m.provenance),
    "\\verb|" + r.digest + "|",
    "\\end{document}",
  ]
    .join("\n\n")
    .replace(/\n\n(?=(?:Candidate|[^\n]* & |\\end\{tabular\}))/g, "\n");
}
const xml = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function figure(r: Report) {
  const rows = r.results.full;
  const max =
    Math.max(
      0,
      ...rows.flatMap((v) => [v.mean, v.lo, v.hi].map((n) => Math.abs(n ?? 0))),
    ) || 1;
  const x = (n: number) => 405 + (210 * n) / max;
  const height = 126 + rows.length * 50;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ' +
    height +
    '" width="800" height="' +
    height +
    '" font-family="sans-serif" font-size="16" fill="#132938"><rect width="100%" height="100%" fill="white"/><text x="20" y="29" font-weight="600">' +
    xml(
      r.metadata.metric +
        " · mean difference vs " +
        r.metadata.labels[r.settings.ref] +
        " with 95% percentile intervals",
    ) +
    '</text><path d="M405 48V' +
    (height - 52) +
    '" stroke="#8393a1" stroke-dasharray="4 4"/>' +
    rows
      .map((c, i) => {
        const y = 70 + 50 * i;
        return (
          '<g transform="translate(0 ' +
          y +
          ')"><text x="20" y="5">' +
          xml(c.label) +
          "</text>" +
          (c.lo === null || c.hi === null
            ? ""
            : '<path d="M' +
              x(c.lo) +
              " 0H" +
              x(c.hi) +
              '" stroke="#327977" stroke-width="3"/>') +
          (c.mean === null
            ? ""
            : '<circle cx="' + x(c.mean) + '" r="6" fill="#174b58"/>') +
          '<text x="650" y="5">' +
          format(c.mean) +
          " · n=" +
          c.n +
          "</text></g>"
        );
      })
      .join("") +
    [-max, 0, max]
      .map(
        (n) =>
          '<text x="' +
          x(n) +
          '" y="' +
          (height - 20) +
          '" text-anchor="middle">' +
          format(n) +
          "</text>",
      )
      .join("") +
    "</svg>"
  );
}
