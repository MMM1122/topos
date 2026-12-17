import { computePersistence, type Source } from "../lib/persistence";
onmessage = ({ data }: { data: { source: Source; dimension: number } }) => {
  try {
    postMessage({ diagram: computePersistence(data.source, data.dimension) });
  } catch (error) {
    postMessage({ error: error instanceof Error ? error.message : "unknown" });
  }
};
