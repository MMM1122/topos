import { type Config, trial, plan } from "../lib/arena";
let paused = false,
  index = 0,
  config: Config,
  timer: ReturnType<typeof setTimeout>;
function step() {
  if (paused) return;
  const { settings, agent, seed, held, condition, total } = plan(config, index);
  if (index >= total) {
    postMessage({ done: true });
    return;
  }
  postMessage({ row: trial(settings, agent, seed, held, condition) });
  index++;
  timer = setTimeout(step, 0);
}
onmessage = ({ data }) => {
  if (data === "pause") {
    paused = true;
    clearTimeout(timer);
  } else if (data === "resume") {
    if (paused) {
      paused = false;
      step();
    }
  } else {
    config = data;
    step();
  }
};
