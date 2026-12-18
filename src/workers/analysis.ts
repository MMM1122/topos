import {
  validateSplit,
  type Dataset,
  type Settings,
} from "../lib/research/analysis";
onmessage = ({ data }: { data: { dataset: Dataset; settings: Settings } }) => {
  try {
    postMessage({ result: validateSplit(data.dataset, data.settings) });
  } catch {
    postMessage({ error: true });
  }
};
