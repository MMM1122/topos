"use client";
import { useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  RotateCcw,
  Maximize,
  Minimize,
  Orbit,
  Scan,
  X,
} from "lucide-react";
import { createScene, connections } from "@/lib/emergence";
import { useT, useLab } from "@/stores/useLab";
export function Emergence() {
  const t = useT(),
    reduced = useLab((s) => s.reduced);
  const canvas = useRef<HTMLCanvasElement>(null),
    time = useRef(0),
    startup = useRef(true),
    reset = useRef(() => {});
  const [paused, pause] = useState(false),
    [local, zoom] = useState(false),
    [full, expand] = useState(false),
    [selected, select] = useState(-1),
    [phase, setPhase] = useState(3);
  const [playAnyway, allow] = useState(false);
  const stopped = paused || (reduced && !playAnyway);
  const state = useRef({ local, selected, stopped, reduced });
  useEffect(() => {
    state.current = { local, selected, stopped, reduced };
  }, [local, selected, stopped, reduced]);
  useEffect(() => {
    const el = canvas.current!,
      scene = createScene(el);
    let dirty = true,
      previous = state.current;
    reset.current = () => {
      scene.reset();
      startup.current = false;
      time.current = 0;
      dirty = true;
    };
    const obs = new ResizeObserver(() => {
      scene.resize();
      dirty = true;
    });
    obs.observe(el);
    const pos = (e: PointerEvent) => ({
      x: e.clientX - el.getBoundingClientRect().left,
      y: e.clientY - el.getBoundingClientRect().top,
    });
    function down(e: PointerEvent) {
      dirty = true;
      const p = pos(e);
      scene.move(p);
      const i = scene.nearest(p);
      select(i);
      scene.drag(i);
      if (i >= 0) el.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      dirty = true;
      const p = pos(e);
      scene.move(p);
      el.style.cursor = scene.nearest(p) >= 0 ? "grab" : "crosshair";
    }
    function up() {
      scene.drag(-1);
    }
    function leave() {
      dirty = true;
      scene.move({ x: -1000, y: -1000 });
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", key);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    let frame = 0,
      last = 0,
      visible = true;
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    view.observe(el);
    function animate(now: number) {
      frame = requestAnimationFrame(animate);
      if (!visible || now - last < 40) return;
      const s = state.current;
      if (s.stopped && !dirty && s === previous) return;
      if (s.reduced && startup.current) {
        time.current = 7;
        startup.current = false;
      }
      if (!s.stopped)
        time.current +=
          Math.min(0.1, (now - last) / 1000) * (startup.current ? 7 : 1);
      if (time.current >= 7) startup.current = false;
      dirty = false;
      previous = s;
      last = now;
      const p = scene.paint(
        time.current,
        s.local,
        s.selected,
        s.reduced && s.stopped,
      );
      if (p !== undefined) setPhase(p);
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      obs.disconnect();
      view.disconnect();
      window.removeEventListener("keydown", key);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);
  const stages = t(
    "Particles|Local edges|Clusters|Bridges|Abstraction|Bottleneck|New path|Reorganization",
    "粒子|局部连接|聚类|桥接|抽象|瓶颈|新路径|重组",
  ).split("|");
  return (
    <div className={"sim" + (full ? " fullscreen" : "")}>
      <div className="art">
        <canvas
          ref={canvas}
          aria-label={t(
            "Emergence of thought. Select or drag a bright node.",
            "思维涌现。选择或拖动发光的节点。",
          )}
        />
        {selected >= 0 && (
          <div className="inspector">
            <div className="row spread">
              <b>
                v{selected + 1} · {stages[phase]}
              </b>
              <button aria-label="Close" onClick={() => select(-1)}>
                <X size={16} />
              </button>
            </div>
            {t("Adjacent", "相邻节点")} ·{" "}
            {connections(selected, phase)
              .map((i) => "v" + (i + 1))
              .join(", ") || "∅"}
            <br />
            {t("Dragging changes position only.", "拖动仅改变位置。")}
          </div>
        )}
      </div>
      <div className="simbar">
        <div className="figure">
          <span className="signal" />
          <span className="mono">{t("Fig. 01", "图 01")}</span>
          <i />
          {t("Emergence of Thought", "思维的涌现")}
        </div>
        <div className="row controls">
          <div className="seg">
            <button aria-pressed={!local} onClick={() => zoom(false)}>
              <Orbit size={16} />
              {t("Global", "全局")}
            </button>
            <button aria-pressed={local} onClick={() => zoom(true)}>
              <Scan size={15} />
              {t("Local", "局部")}
            </button>
          </div>
          <i />
          <button
            aria-label={stopped ? t("Play", "播放") : t("Pause", "暂停")}
            onClick={() => {
              allow(true);
              pause(!stopped);
            }}
          >
            {stopped ? <Play /> : <Pause />}
          </button>
          <button
            aria-label={t("Restart", "重新开始")}
            onClick={() => {
              reset.current();
              select(-1);
              zoom(false);
              allow(true);
              pause(false);
            }}
          >
            <RotateCcw />
          </button>
          <button
            aria-label={t("Fullscreen", "全屏")}
            onClick={() => expand(!full)}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </div>
  );
}
