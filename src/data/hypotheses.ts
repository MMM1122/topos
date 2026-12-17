import { sources } from "./library";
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
    question: proposals[i][+zh as 0 | 1][0],
    source: sources[proposals[i][2]][3],
    extra: {
      "Theoretical motivation": proposals[i][+zh as 0 | 1][1],
      Assumptions: proposals[i][+zh as 0 | 1][2],
      "Operational definitions": proposals[i][+zh as 0 | 1][3],
      "Predicted observations": zh ? bcn : body,
      "Competing explanations": proposals[i][+zh as 0 | 1][4],
      "Supporting evidence": "",
      "Contradictory evidence": "",
    },
    date: "",
    history: [],
  }));
  return [
    ...entries.filter((e) => e.kind === "Registry"),
    ...seeds.filter((s) => !entries.some((e) => e.id === s.id)),
  ];
}

const proposals = [
  [
    [
      "When does a new relation change task success?",
      "Model retrieval may depend on paths.",
      "Claims have a fixed answer key.",
      "Vary the fraction of valid links and score reachability on held-out pairs.",
      "A linear increase could explain the same data.",
    ],
    [
      "新增关系何时改变任务成功率？",
      "模型检索可能依赖路径。",
      "关系具有固定答案表。",
      "改变有效边比例，在留出点对上评估可达性。",
      "线性增长也可能解释数据。",
    ],
    5,
  ],
  [
    [
      "Which features can be dropped without reducing test accuracy?",
      "Relevant inputs may suffice for classification.",
      "Train and test examples follow the same generating rule.",
      "Compare nearest-neighbor accuracy with all features and with x1 and x2 only.",
      "Fewer noisy distance terms may account for the gain.",
    ],
    [
      "舍弃哪些特征不影响测试准确率？",
      "相关输入可能足以分类。",
      "训练与测试使用相同生成规则。",
      "比较所有特征与仅 x1、x2 的最近邻准确率。",
      "收益可能源于噪声距离项减少。",
    ],
    8,
  ],
  [
    [
      "Can restructuring resolve a search impasse?",
      "Group structure may let search avoid detours.",
      "Every coarse transition can be refined.",
      "Compare success and charged work for fixed and structural search on identical seeds.",
      "A better priority rule alone might be sufficient.",
    ],
    [
      "重组能否打破搜索僵局？",
      "组结构可能避免绕路。",
      "每次粗粒度转移均可细化。",
      "相同种子下比较固定与结构搜索的成功率和工作量。",
      "更好的排序规则本身可能就足够。",
    ],
    1,
  ],
  [
    [
      "When should observation scope change?",
      "Local evidence can be misleading.",
      "Observation caps and exposure duration are held constant.",
      "Compare direction accuracy across local, global and adaptive views on paired fields.",
      "Greater coverage alone may explain the difference.",
    ],
    [
      "何时应改变观察范围？",
      "局部证据可能误导。",
      "固定观察上限和曝光时长。",
      "在配对场景中比较局部、全局和自适应的方向准确率。",
      "更大覆盖范围可能足以解释差异。",
    ],
    12,
  ],
  [
    [
      "Does estimating the value of switching improve held-out success?",
      "Computing an abstraction consumes budget.",
      "All policies receive the same graph and task definition.",
      "Preselect a budget and compare held-out success against fixed and structural search.",
      "The priority scan cost could dominate the result.",
    ],
    [
      "估计切换价值能否提高留出成功率？",
      "构建抽象会消耗预算。",
      "所有策略使用相同图和任务定义。",
      "预先选择预算并与固定及结构搜索比较留出成功率。",
      "排序扫描成本可能主导结果。",
    ],
    7,
  ],
  [
    [
      "What happens after removing external input?",
      "Recurrent interactions can sustain change.",
      "Set noise to zero and fix the feedback weights.",
      "After withdrawal measure the maximum change per step against a tolerance of 0.00001.",
      "A long transient could imitate sustained dynamics.",
    ],
    [
      "移除外部输入后会怎样？",
      "循环交互可以维持变化。",
      "噪声设为零并固定反馈权重。",
      "移除输入后比较每步最大变化与 0.00001 的容差。",
      "较长暂态可能模仿持续动力学。",
    ],
    13,
  ],
  [
    [
      "When does a shortcut rule exclude a valid path?",
      "Pruning can reduce the candidate set.",
      "Adjacency is ground truth and visual proximity is optional.",
      "Record expansions and the optimality gap with and without the proposed rule.",
      "A change of exploration order might reduce work.",
    ],
    [
      "捷径规则何时会排除有效路径？",
      "剪枝可以减少候选。",
      "邻接关系为真值，视觉接近为可选条件。",
      "记录使用与不使用规则时的扩展数和最优差距。",
      "改变探索顺序也可能减少工作量。",
    ],
    9,
  ],
] as const;
