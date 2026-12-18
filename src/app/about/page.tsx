"use client";
import Link from "next/link";
import { useT } from "@/stores/useLab";
export default function About() {
  const t = useT();
  return (
    <article className="page wrap">
      <div className="eyebrow">
        <b />
        {t("About the project", "关于项目")}
      </div>
      <h1>TOPOS</h1>
      <section className="text stack">
        <h2>
          {t(
            "Understanding as Structure. Thinking as Transformation. Intelligence as Reorganization.",
            "理解即结构。思考即变换。智能即重组。",
          )}
        </h2>
        <p>
          {t(
            "TOPOS is an independent computational cognition playground. A graph is a choice about what to represent. A good test asks which observations would expose the limits of that choice.",
            "TOPOS 是一个独立计算认知实验平台。图体现对表征内容的选择，好的检验会问哪些观察能揭示这种选择的局限。",
          )}
        </p>
        <p>
          {t(
            "The opening figure illustrates information, organization, abstraction and restructuring. Restart it to watch isolated samples form a network. Dragging a node changes geometry. The simulation also edits relationships as it progresses.",
            "开场图演示信息、组织、抽象和重组。重新开始观察孤立粒子形成网络。拖动节点改变几何，模拟也会随进程编辑关系。",
          )}
        </p>
        <h2>{t("Data and research ethics", "数据与研究伦理")}</h2>
        <p>
          {t(
            "The live site uses Vercel Web Analytics to count visits to public pages. TOPOS removes query parameters and URL fragments from page views. It sends no study responses, notebook content or experiment results to analytics.",
            "正式网站使用 Vercel Web Analytics 统计公开页面的访问量。TOPOS 会从浏览记录中移除网址查询参数和片段，不会向分析服务发送研究回答、笔记内容或实验结果。",
          )}
        </p>
        <p>
          {t(
            "Notebook entries, participant responses, experiments and reading records stay in this browser. Export them to keep a backup. Clearing site data removes local records. External references open only when followed. Formal human-subjects research may require institutional ethics approval.",
            "笔记、参与者回答、实验和阅读记录均保留在本浏览器。请导出备份。清除网站数据会移除本地记录。点击后才会打开外部文献。正式的人类参与者研究可能需要机构伦理审批。",
          )}
        </p>
        <p>
          {t(
            "Collaboration is optional. The team board sends only posts and explicitly attached training settings to a private GitHub repository when you publish. Keep participant information out of board messages. The study workspace never uploads responses.",
            "协作功能为可选项。发布时，团队协作板仅将帖子和主动附加的训练配置发送到私有 GitHub 仓库。请勿在协作板中填写参与者信息。研究工作区不会上传回答。",
          )}
        </p>
        <div className="row">
          <Link href="/lab/topology#persistence">
            {t("Persistent homology", "持久同调")} →
          </Link>
          <Link href="/theory">{t("Research assumptions", "研究假设")} →</Link>
          <Link href="/lab/sculptor">
            {t("Thought Sculptor", "思维雕塑家")} →
          </Link>
        </div>
      </section>
    </article>
  );
}
