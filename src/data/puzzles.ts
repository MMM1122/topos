// The first two fields describe the task before hints are requested.
export const puzzles = [
  [
    [
      "Cover all nine dots with four continuous straight segments.",
      "用四段连续直线覆盖全部九点。",
    ],
    [
      "Choose five consecutive endpoints. No pen lifts or zero-length strokes.",
      "依次选择五个端点，不抬笔且每段长度非零。",
    ],
    ["Which points must the line visit?", "直线必须经过哪些点？"],
    [
      "Extend a stroke through a row and beyond the last dot.",
      "穿过一行并延伸到最后一点之外。",
    ],
    [
      "You may have assumed that endpoints must stay inside the square.",
      "你可能假定端点必须在方形内部。",
    ],
    [
      "Use the outer guides to define intersections beyond the dots.",
      "利用外围辅助点确定九点以外的交点。",
    ],
    [
      "May the same drawing rule extend a line outside a four-by-four grid?",
      "相同绘制规则是否允许线段超出四乘四点阵？",
    ],
  ],
  [
    [
      "Move one match to make 6 + 4 = 4 true.",
      "移动一根火柴，使 6 + 4 = 4 成立。",
    ],
    [
      "Select a lit segment and an empty slot. Only digits change. All three must be valid seven-segment numerals.",
      "选择亮起的线段和一个空位。仅改变数字，三个数须符合七段显示规则。",
    ],
    [
      "What first addend leaves the second unchanged?",
      "哪个加数不会改变第二个数？",
    ],
    ["Inspect the first digit’s middle bar.", "观察第一个数字的中间横线。"],
    ["A match may move within the same digit.", "火柴可以在同一数字内部移动。"],
    [
      "View each digit as seven available slots. The display below decodes your move.",
      "把每个数字视为七个槽位。下方解码你的操作。",
    ],
    [
      "In 6 + 5 = 5, does moving the middle segment of 6 to its upper right solve the equation?",
      "在 6 + 5 = 5 中，把 6 的中间横线移到右上能否解题？",
    ],
  ],
  [
    [
      "Mount an unlit candle on a level tray using a box of pins and a wall.",
      "用一盒图钉在墙上搭一个水平托盘放置未点燃的蜡烛。",
    ],
    [
      "Each action happens once. Free the pins before fastening anything. A mounted tray must support the candle.",
      "每个动作一次。固定物体前须先取出图钉，蜡烛必须由已固定的托盘支撑。",
    ],
    [
      "List the container separately from its contents.",
      "把容器和内容物分开列出。",
    ],
    ["The box has a flat bottom and a rim.", "盒子有平底与边缘。"],
    ["Packaging can serve a second purpose.", "包装也可另作他用。"],
    [
      "Separate the pins, box and candle into fastener, support and load.",
      "将图钉、盒子和蜡烛分别看作固定件、支撑和载荷。",
    ],
    [
      "Is a loose pile of pins alone a rigid platform with a raised rim?",
      "仅一堆散落的图钉能构成带边缘的刚性平台吗？",
    ],
  ],
  [
    [
      "Add one link to A—B—C—D—E so the graph diameter becomes two.",
      "在 A—B—C—D—E 添加一条边，使图直径为 2。",
    ],
    [
      "Select two distinct non-neighbors. All edges cost one. Minimize the maximum distance across every pair.",
      "选择两个不同且不相邻的节点。所有边成本均为 1，最小化最长点对距离。",
    ],
    ["Check the farthest pair after each edit.", "每次编辑后检查最远点对。"],
    ["Try closing the chain.", "尝试闭合链条。"],
    [
      "Visual distance does not determine the cost of a link.",
      "视觉距离不决定边成本。",
    ],
    [
      "A circular layout preserves the original adjacency.",
      "圆形布局保留原始邻接关系。",
    ],
    [
      "Does connecting the ends of a six-vertex chain also give diameter two?",
      "连接六点链的首尾后，直径也为 2 吗？",
    ],
  ],
  [
    [
      "Find the rule that accepts 2, 4, 6 and rejects 6, 4, 2.",
      "找出接受 2、4、6 而拒绝 6、4、2 的规则。",
    ],
    [
      "Submit at least one new integer triple to the oracle and select the generating rule from the three candidates.",
      "提交至少一组新整数三元组并从三个候选规则中选择生成规则。",
    ],
    [
      "Find an example on which the candidates disagree.",
      "寻找候选规则给出不同预测的样例。",
    ],
    ["Try increasing numbers with unequal gaps.", "试试间距不等的递增数字。"],
    ["Successive increments need not be equal.", "相邻增量不必相同。"],
    [
      "The table now displays successive differences instead of raw values.",
      "表格现显示相邻差值，而非原数值。",
    ],
    ["Does the same rule accept 1, 2, 9?", "相同规则接受 1、2、9 吗？"],
  ],
  [
    [
      "Build four equilateral triangles using six equal rods.",
      "用六根等长杆构造四个等边三角形。",
    ],
    [
      "Join four vertices with six unit edges. Adjust D’s height above the base so that all faces have unit sides.",
      "用六条单位边连接四个顶点。调整 D 高度，使所有面的边长为 1。",
    ],
    ["How many faces may share a rod?", "一根杆可以被多少个面共用？"],
    ["Lift the central point away from the triangle.", "把中心点抬离底面。"],
    [
      "You may have assumed all rods lie in a plane.",
      "你可能假定所有杆必须共面。",
    ],
    [
      "An oblique projection reveals the vertical coordinate.",
      "斜投影显示竖直坐标。",
    ],
    [
      "If all four vertices lie in the base plane, are all four faces still equilateral?",
      "四点均回到底面时，四个面仍然都是等边三角形吗？",
    ],
  ],
];
