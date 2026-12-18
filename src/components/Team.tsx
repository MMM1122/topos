"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useT, download } from "@/stores/useLab";
import { stamp, useRecords, appendRecords } from "@/lib/research/storage";
import {
  type Post,
  privateBoard,
  kinds,
  mergeBoard,
  pack,
  unpack,
} from "@/lib/research/team";
import type { LearningRun } from "@/lib/research/learning";
import { Pick, Workspace } from "./ui";

export function Team() {
  const t = useT(),
    router = useRouter();
  const posts = useRecords<Post>("board"),
    runs = useRecords<LearningRun>("runs");
  const [author, as] = useState(""),
    [body, write] = useState(""),
    [kind, tag] = useState(kinds[0]),
    [parent, reply] = useState(""),
    [attachment, attach] = useState("");
  const [repo, path] = useState(""),
    token = useRef<HTMLInputElement>(null);
  const [status, say] = useState(""),
    [busy, wait] = useState(false);
  const [remote, stage] = useState<{
    sha: string;
    posts: Post[];
    repo: string;
  } | null>(null);
  const [ready, review] = useState("");
  const names = t(
    "Proposal|Review|Replication|Decision",
    "提案|评审|复现|决策",
  ).split("|");
  const messages: Record<string, string> = {
    added: t("Posted locally", "已保存到本地"),
    imported: t("Merged locally", "已合并至本地"),
    pulled: t(
      "Pulled and merged locally. Review the entire board before publishing.",
      "已拉取并在本地合并。发布前请检查整个协作板。",
    ),
    published: t("Published to the private repository", "已发布至私有仓库"),
    public: t("Only private repositories are accepted.", "仅允许私有仓库。"),
    credentials: t(
      "Enter owner/repository and a temporary token.",
      "请输入所有者/仓库及临时令牌。",
    ),
    access: t(
      "Check repository access, file permission and branch protection.",
      "请检查仓库权限、文件权限和分支保护。",
    ),
    conflict: t(
      "Conflicting revision. Pull again before publishing. Conflicting post IDs are rejected.",
      "版本冲突，发布前请重新拉取。拒绝冲突的帖子编号。",
    ),
    size: t(
      "Board limit reached. Maximum 500 posts and 700 KB.",
      "协作板上限为 500 条和 700 KB。",
    ),
    format: t("Invalid board or configuration.", "协作板或配置无效。"),
    error: t(
      "Operation failed. Check the file, browser storage or connection.",
      "操作失败。请检查文件、浏览器存储或网络。",
    ),
  };
  async function perform(task: () => Promise<void>) {
    if (busy) return;
    wait(true);
    say("");
    review("");
    try {
      await task();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "error";
      say(Object.hasOwn(messages, msg) ? msg : "error");
    } finally {
      wait(false);
    }
  }
  async function merge(incoming: Post[]) {
    const combined = mergeBoard(posts, incoming);
    await appendRecords({ board: combined });
  }
  const selected = posts.find((p) => p.id === parent);
  const snapshot = JSON.stringify(posts);
  return (
    <Workspace
      controls={
        <>
          <h3>{t("Add to this board", "添加到协作板")}</h3>
          <label className="field">
            {t("Research alias", "研究别名")}
            <input
              value={author}
              maxLength={36}
              onChange={(e) => as(e.target.value)}
            />
          </label>
          <Pick
            label={t("Post type", "帖子类型")}
            value={kind}
            items={kinds.map((k, i) => [k, names[i]])}
            set={tag}
          />
          {selected && (
            <button className="btn" onClick={() => reply("")}>
              {t("Replying to", "正在回复")} {selected.author} ×
            </button>
          )}
          <label className="field">
            {t("Board message", "协作板留言")}
            <textarea
              value={body}
              maxLength={2000}
              rows={5}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <Pick
            label={t("Attach training settings only", "仅附训练设置")}
            items={[
              ["", t("No attachment", "无附件")],
              ...runs.map((r): [string, string] => [
                r.id,
                r.config.family +
                  " · " +
                  r.config.seed +
                  " · " +
                  r.createdAt.slice(0, 19),
              ]),
            ]}
            value={attachment}
            set={attach}
          />
          <button
            className="btn primary"
            disabled={busy || !author.trim() || !body.trim()}
            onClick={() =>
              perform(async () => {
                const post = {
                  ...stamp(),
                  body: body.trim(),
                  kind,
                  author: author.trim(),
                  parent,
                  training: runs.find((r) => r.id === attachment)?.config,
                };
                await merge([post]);
                write("");
                reply("");
                attach("");
                say("added");
              })
            }
          >
            {t("Post locally", "发布到本地")}
          </button>
          <button
            className="btn"
            disabled={!posts.length}
            onClick={() =>
              download("topos-board.json", pack(posts), "application/json")
            }
          >
            {t("Export board", "导出协作板")}
          </button>
          <label className="field">
            {t("Merge board file", "合并协作板文件")}
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void perform(async () => {
                    if (f.size > 750000) throw Error("size");
                    await merge(unpack(await f.text()));
                    say("imported");
                  });
                e.target.value = "";
              }}
            />
          </label>
        </>
      }
    >
      <p>
        {t(
          "Share research questions, reviews and repeatable simulation settings. Only board posts and attached numerical training designs are exchanged. Keep responses, names and private notes out of board messages.",
          "分享研究问题、评审和可复现的模拟设置。只交换协作板帖子及所附的训练配置。请勿在留言中填写回答、姓名或私人笔记。",
        )}
      </p>
      <details className="panel">
        <summary>
          {t("Optional private GitHub sync", "可选的私有 GitHub 同步")}
        </summary>
        <div className="stack">
          <p>
            {t(
              "Use a dedicated private repository shared with your collaborators. A short-lived fine-grained token needs Contents read access to pull and write access to publish. Enter it only here. It is sent directly to api.github.com on your request and never saved by TOPOS. GitHub records commit authors and history.",
              "请使用与协作者共享的专用私有仓库。拉取需要短期细粒度令牌的内容读取权限，发布需要写入权限。仅在此输入令牌。经你操作后直接发送至 api.github.com，TOPOS 不保存令牌。GitHub 会记录提交作者和历史。",
            )}
          </p>
          <a
            href="https://docs.github.com/en/rest/repos/contents"
            rel="noreferrer"
            target="_blank"
          >
            {t("GitHub file API", "GitHub 文件接口")} ↗
          </a>
          <fieldset className="stack" disabled={busy}>
            <label className="field">
              {t("Private repository", "私有仓库")}
              <input
                value={repo}
                placeholder="owner/repository"
                onChange={(e) => {
                  path(e.target.value.trim());
                  review("");
                  stage(null);
                }}
              />
            </label>
            <label className="field">
              {t("Temporary GitHub token", "临时 GitHub 令牌")}
              <input
                ref={token}
                type="password"
                autoComplete="off"
                onChange={() => review("")}
              />
            </label>
            <div className="row">
              <button
                className="btn"
                onClick={() =>
                  perform(async () => {
                    stage(null);
                    const result = await privateBoard(
                      repo,
                      token.current?.value ?? "",
                    ).read();
                    await merge(result.posts);
                    stage({ ...result, repo });
                    say("pulled");
                  })
                }
              >
                {t("Pull and merge", "拉取并合并")}
              </button>
              <button
                className="btn"
                onClick={() => {
                  if (token.current) token.current.value = "";
                  stage(null);
                  review("");
                  say("");
                }}
              >
                {t("Disconnect", "断开连接")}
              </button>
            </div>
            {remote && remote.repo === repo && (
              <>
                <p>
                  {t(
                    "This publishes every local board post, including previously imported posts, to",
                    "将全部本地帖子（包括已导入帖子）发布到",
                  )}{" "}
                  {repo}/topos-board.json · {posts.length}
                </p>
                <pre className="scroll">{JSON.stringify(posts, null, 2)}</pre>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={ready === snapshot}
                    onChange={(e) => review(e.target.checked ? snapshot : "")}
                  />
                  {t(
                    "I reviewed these posts for sharing",
                    "我已检查待分享内容",
                  )}
                </label>
                <button
                  className="btn primary"
                  disabled={ready !== snapshot || !posts.length}
                  onClick={() =>
                    perform(async () => {
                      const next = mergeBoard(remote.posts, posts);
                      if (next.length !== posts.length) throw Error("conflict");
                      const sha = await privateBoard(
                        repo,
                        token.current?.value ?? "",
                      ).publish(next, remote.sha);
                      stage({ sha, posts: next, repo });
                      say("published");
                    })
                  }
                >
                  {t("Publish reviewed board", "发布已检查的协作板")}
                </button>
              </>
            )}
          </fieldset>
        </div>
      </details>
      <output role="status">
        {busy ? t("Working…", "处理中…") : messages[status]}
      </output>
      <h2>
        {t("Research board", "研究协作板")} · {posts.length}
      </h2>
      {posts.map((p) => (
        <div className="panel stack sm break-words" key={p.id}>
          <div className="row spread">
            <span className="mono">
              {names[kinds.indexOf(p.kind)]} · {p.author}
            </span>
            <small>{new Date(p.createdAt).toLocaleString()}</small>
          </div>
          {p.parent && (
            <p className="notice">
              ↳{" "}
              {posts.find((x) => x.id === p.parent)?.body.slice(0, 120) ??
                p.parent}
            </p>
          )}
          <p className="whitespace-pre-wrap">{p.body}</p>
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                reply(p.id);
                tag("Review");
                document.querySelector("aside")?.scrollIntoView();
              }}
            >
              {t("Reply", "回复")}
            </button>
            {p.training && (
              <button
                className="btn"
                onClick={() => {
                  sessionStorage.setItem(
                    "topos-replicate",
                    JSON.stringify(p.training),
                  );
                  router.push("/research/learning");
                }}
              >
                {t("Load for replication", "载入复现设置")} · {p.training.seed}{" "}
                →
              </button>
            )}
          </div>
        </div>
      ))}
    </Workspace>
  );
}
