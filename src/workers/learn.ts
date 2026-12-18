import {
  createLearner,
  evaluate,
  type Training,
  type Model,
} from "../lib/research/learning";
type Job = { config: Training; model?: Model; start: number; end: number };
onmessage = ({ data }: { data: Job }) => {
  const { config, model, end } = data;
  const learner = model ? null : createLearner(config);
  let i = data.start,
    paused = false,
    timer: ReturnType<typeof setTimeout>;
  function step() {
    if (paused) return;
    const rows = [];
    const next = Math.min(end, i + (learner ? 24 : 12));
    for (; i < next; i++) {
      if (learner) learner.train(i);
      else rows.push(evaluate(config, model!, i));
    }
    postMessage({
      progress: i,
      rows,
      curve: learner?.curve,
      trainingWork: learner?.work,
      model: i === end ? learner?.model : undefined,
      done: i === end,
    });
    if (i < end) timer = setTimeout(step, 0);
  }
  onmessage = ({ data }) => {
    if (data === "pause") {
      paused = true;
      clearTimeout(timer);
    }
    if (data === "resume" && paused) {
      paused = false;
      if (i < end) step();
    }
  };
  step();
};
