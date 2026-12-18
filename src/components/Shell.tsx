"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  Globe2,
  Menu,
  X,
  Settings2,
  Check,
} from "lucide-react";
import { MotionConfig } from "framer-motion";
import { labs, research } from "@/data/pages";
import { useLab, useT } from "@/stores/useLab";
export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="TOPOS">
      <svg
        width="44"
        height="44"
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
      >
        {Array.from({ length: 16 }, (_, i) => (
          <ellipse
            key={i}
            cx="24"
            cy="18"
            rx="9.8"
            ry="14.7"
            transform={"rotate(" + i * 22.5 + " 24 24)"}
          />
        ))}
      </svg>
      TOPOS
    </Link>
  );
}
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [menu, toggle] = useState("");
  const { zh, reduced, update } = useLab();
  const [issue, warn] = useState(false);
  const t = useT();
  useEffect(() => {
    const problem = () => warn(true);
    window.addEventListener("topos-storage-error", problem);
    try {
      useLab.persist.rehydrate();
      if (
        !localStorage.getItem("topos.v1") &&
        matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        update({ reduced: true });
    } catch {
      problem();
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle("");
    };
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("topos-storage-error", problem);
    };
  }, [update]);
  useEffect(() => {
    document.documentElement.lang = zh ? "zh-CN" : "en";
    document.documentElement.classList.toggle("still", reduced);
  }, [zh, reduced]);
  const open = (name: string) => toggle(menu === name ? "" : name);
  const link = (url: string, name: string) => (
    <Link
      href={url}
      key={url}
      className={path === url ? "current" : ""}
      onClick={() => toggle("")}
    >
      {name}
    </Link>
  );
  const labLinks = labs.map(([slug, en, cn], i) => (
    <Link href={"/lab/" + slug} key={slug} onClick={() => toggle("")}>
      <small>0{i + 1}</small> {t(en, cn)}
    </Link>
  ));
  const nav = (
    <>
      {link("/", t("Overview", "概览"))}
      {link("/theory", t("Theory", "理论"))}
      <button
        className={path.startsWith("/lab") ? "current" : ""}
        onClick={() => open("labs")}
      >
        {t("Laboratories", "实验室")} <ChevronDown size={13} />
      </button>
      {research
        .filter((_, i) => i !== 1 && i < 4)
        .map(([slug, en, cn]) => link("/research/" + slug, t(en, cn)))}
    </>
  );
  return (
    <MotionConfig reducedMotion={reduced ? "always" : "user"}>
      <header>
        <div className="wrap head">
          <Logo />
          <nav>{nav}</nav>
          <div className="tools">
            <button onClick={() => open("lang")} aria-label="Language">
              <Globe2 size={17} />
              {zh ? "中文" : "EN"}
              <ChevronDown size={12} />
            </button>
            <i />
            <button
              aria-label={t("Settings", "设置")}
              onClick={() => open("settings")}
            >
              <Settings2 size={19} />
            </button>
            <button
              className="mobile"
              aria-label="Menu"
              onClick={() => open("mobile")}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          {menu && (
            <>
              <div className="veil" onClick={() => toggle("")} />
              <div className={"popup " + menu}>
                {menu === "labs" ? (
                  labLinks
                ) : menu === "mobile" ? (
                  <>
                    {nav}
                    {research
                      .slice(4)
                      .map(([slug, en, cn]) =>
                        link("/research/" + slug, t(en, cn)),
                      )}
                    {link("/research/hypotheses", t("Hypotheses", "假说"))}
                    {link("/about", t("About", "关于"))}
                  </>
                ) : menu === "lang" ? (
                  ["English", "简体中文"].map((name, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        update({ zh: !!i });
                        toggle("");
                      }}
                    >
                      {name}
                      {zh === !!i && <Check size={15} />}
                    </button>
                  ))
                ) : (
                  <>
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={reduced}
                        onChange={(e) => update({ reduced: e.target.checked })}
                      />
                      {t("Reduced motion", "减少动态效果")}
                    </label>
                    {link("/research/hypotheses", t("Hypotheses", "假说"))}
                    {link("/about", t("About TOPOS", "关于 TOPOS"))}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </header>
      {issue && (
        <div role="alert" className="notice">
          {t(
            "Local storage is full or blocked. Export your records before leaving.",
            "本地存储已满或受限。请在离开前导出记录。",
          )}
        </div>
      )}
      <main>{children}</main>
      <footer>
        <div className="wrap">
          <div className="row spread">
            <Logo />
            {link("/about", t("About the project", "关于项目"))}
            <Link href="/research/hypotheses">
              {t("Hypothesis registry", "假说登记")} <ArrowUpRight size={15} />
            </Link>
          </div>
          <p>
            {t(
              "Do we understand the world by discovering its structure, or by constructing representations through which it becomes understandable?",
              "我们通过发现世界的结构来理解世界，还是通过构造使世界可理解的表征？",
            )}
          </p>
          <div className="row research-links">
            {research
              .slice(4)
              .map(([slug, en, cn]) => link("/research/" + slug, t(en, cn)))}
          </div>
          <div className="motto">
            {t("Knowledge is what we represent.", "知识是我们所表征的内容。")}{" "}
            {t(
              "Understanding is how we organize it.",
              "理解是我们组织它的方式。",
            )}{" "}
            {t(
              "Intelligence is knowing when to reorganize it.",
              "智能是知道何时需要重组。",
            )}
          </div>
        </div>
      </footer>
    </MotionConfig>
  );
}
