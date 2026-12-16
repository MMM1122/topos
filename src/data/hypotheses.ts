import type { Entry } from "../stores/useLab";
export const statuses = [
  "Proposed",
  "Operationalized",
  "Under investigation",
  "Mixed evidence",
  "Provisionally supported",
  "Not supported",
  "Revised",
  "Rejected",
];
export const initial = [
  [
    "Structural Emergence",
    "结构涌现",
    "Certain tasks show nonlinear gains as valid relational structure develops.",
    "某些任务的表现会随有效关系的发展而非线性提高。",
    "A linear model predicts held-out retrieval equally well across the entire density sweep.",
    "在整个密度扫描中，线性模型对留出检索结果的预测同样好。",
  ],
  [
    "Invariant-Based Abstraction",
    "基于不变量的抽象",
    "Preserving task-relevant invariants can improve generalization under representational change.",
    "保留任务相关的不变量可以改善表征变化时的泛化。",
    "Keeping the relevant variables gives no held-out accuracy gain across the specified noise range.",
    "在指定噪声范围中，保留相关变量并未提高留出准确率。",
  ],
  [
    "Computational Insight",
    "计算洞察",
    "Restructuring can resolve some impasses at lower cost than continued fixed search.",
    "重组有时能以更低成本突破固定搜索的僵局。",
    "On predefined bottleneck graphs, restructuring uses at least as many operations at equal success.",
    "在预先定义的瓶颈图上，重组在相同成功率下使用的操作并未减少。",
  ],
  [
    "Adaptive Attention",
    "自适应注意力",
    "Switching observation scale can improve performance with misleading local information.",
    "切换观察尺度可以改善局部信息误导时的表现。",
    "At matched exposure and budget, switching does no better than either fixed scope.",
    "在相同曝光和预算下，切换并不优于固定范围。",
  ],
  [
    "Meta-Reasoning",
    "元推理",
    "Cost-aware switching can outperform unconditional restructuring and fixed search in selected families.",
    "在某些任务中，考虑成本的切换可以优于始终重组和固定搜索。",
    "On held-out seeds, success under a fixed budget fails to beat both prespecified baselines.",
    "在留出种子中，固定预算下的成功率无法超过两个预定基线。",
  ],
  [
    "Endogenous Dynamics",
    "内生动力学",
    "Internal interactions can keep changing activation after external input stops.",
    "停止外部输入后，内部交互仍能持续改变激活。",
    "For the declared parameters all trajectories become constant within numerical tolerance after withdrawal.",
    "在指定参数下，移除输入后所有轨迹均在数值容差内变为常数。",
  ],
  [
    "Constraint-Enabled Computation",
    "约束辅助计算",
    "Appropriate constraints can reduce search while incorrect constraints can exclude valid solutions.",
    "适当的约束可减少搜索，错误的约束可能排除有效解。",
    "The proposed pruning rule either removes a valid optimum or saves no expansions on the test set.",
    "给定剪枝规则在测试集上删除有效最优解或无法减少扩展。",
  ],
];
export function registry(entries: Entry[], zh: boolean) {
  const seeds: Entry[] = initial.map(([en, cn, body, bcn, f, fc], i) => ({
    id: "H" + (i + 1),
    kind: "Registry",
    title: zh ? cn : en,
    body: zh ? bcn : body,
    falsify: zh ? fc : f,
    status: "Proposed",
    date: "",
    history: [],
  }));
  return [
    ...entries.filter((e) => e.kind === "Registry"),
    ...seeds.filter((s) => !entries.some((e) => e.id === s.id)),
  ];
}
