export type AdvancedQuestionType =
  | "KANO"
  | "Conjoint"
  | "SUS"
  | "BrandFunnel"
  | "PSM"
  | "AHP"
  | "MaxDiff"
  | "Heatmap";

export interface AdvancedQuestionDefinition {
  type: AdvancedQuestionType;
  label: string;
  purpose: string;
  output: string;
  schema: Record<string, unknown>;
}

const kanoChoices = ["很喜欢", "理所当然", "无所谓", "勉强接受", "很不喜欢"];

export const ADVANCED_QUESTION_DEFINITIONS: AdvancedQuestionDefinition[] = [
  {
    type: "KANO",
    label: "KANO 题型",
    purpose: "识别功能是必备型、期望型、魅力型、无差异型还是反向型。",
    output: "功能分类、满意/不满意系数、优先级建议",
    schema: buildKanoQuestion("kano_remote", "App 远程控制"),
  },
  {
    type: "Conjoint",
    label: "联合分析题型",
    purpose: "通过属性组合选择估计用户对价格、品牌、功能等属性的效用。",
    output: "属性重要性、水平效用、最佳产品组合",
    schema: buildConjointQuestion("conjoint_bundle"),
  },
  {
    type: "SUS",
    label: "SUS 模型",
    purpose: "用 10 个标准问题计算系统可用性得分。",
    output: "SUS 总分、等级、改进建议",
    schema: buildSusQuestion("sus"),
  },
  {
    type: "BrandFunnel",
    label: "品牌漏斗模型",
    purpose: "衡量认知、熟悉、考虑、试用、购买和复购各阶段转化。",
    output: "漏斗转化率、流失节点、品牌增长建议",
    schema: buildBrandFunnelQuestion("brand_funnel"),
  },
  {
    type: "PSM",
    label: "PSM 价格敏感度",
    purpose: "通过四个价格问题估计可接受价格区间。",
    output: "PMC/PME/OPP/IPP、价格曲线",
    schema: buildPsmQuestion("psm"),
  },
  {
    type: "AHP",
    label: "层次分析模型",
    purpose: "用两两比较矩阵计算多准则权重并检查一致性。",
    output: "权重、CI/CR、一致性提示",
    schema: buildAhpQuestion("ahp"),
  },
  {
    type: "MaxDiff",
    label: "MaxDiff 模型",
    purpose: "多轮选择最重要/最不重要项目，得到偏好强弱排序。",
    output: "项目偏好分、排名、显著优势项",
    schema: buildMaxDiffQuestion("maxdiff"),
  },
  {
    type: "Heatmap",
    label: "热力图题型",
    purpose: "收集图片点击坐标，发现用户关注区域。",
    output: "点击热点、区域密度、设计关注路径",
    schema: buildHeatmapQuestion("heatmap"),
  },
];

export function buildKanoQuestion(name: string, feature: string) {
  return {
    type: "panel",
    name,
    title: `${feature} - KANO 评估`,
    elements: [
      {
        type: "radiogroup",
        name: `${name}_functional`,
        title: `如果产品具备「${feature}」，您觉得怎样？`,
        choices: kanoChoices,
        isRequired: true,
      },
      {
        type: "radiogroup",
        name: `${name}_dysfunctional`,
        title: `如果产品不具备「${feature}」，您觉得怎样？`,
        choices: kanoChoices,
        isRequired: true,
      },
    ],
  };
}

export function classifyKano(functional: string, dysfunctional: string) {
  if (functional === "很喜欢" && dysfunctional === "很不喜欢") return "期望型";
  if (functional === "很喜欢" && ["无所谓", "勉强接受", "很不喜欢"].includes(dysfunctional)) return "魅力型";
  if (["理所当然", "无所谓"].includes(functional) && dysfunctional === "很不喜欢") return "必备型";
  if (functional === "很不喜欢" || dysfunctional === "很喜欢") return "反向型";
  return "无差异型";
}

export function buildSusQuestion(name: string) {
  const questions = [
    "我愿意经常使用这个系统",
    "我觉得这个系统过于复杂",
    "我认为这个系统容易使用",
    "我需要技术人员帮助才能使用",
    "这个系统的各项功能整合良好",
    "这个系统存在太多不一致",
    "大多数人可以很快学会使用",
    "这个系统使用起来很笨重",
    "我使用这个系统很有信心",
    "使用前我需要学习很多东西",
  ];

  return {
    type: "matrix",
    name,
    title: "SUS 系统可用性量表",
    rows: questions,
    columns: ["1", "2", "3", "4", "5"],
    isRequired: true,
  };
}

export function calculateSusScore(values: number[]) {
  const total = values.reduce((sum, value, index) => {
    const contribution = index % 2 === 0 ? value - 1 : 5 - value;
    return sum + contribution;
  }, 0);
  return Math.round(total * 2.5 * 10) / 10;
}

export function buildPsmQuestion(name: string) {
  return {
    type: "panel",
    name,
    title: "PSM 价格敏感度",
    elements: [
      { type: "text", inputType: "number", name: `${name}_too_cheap`, title: "低到让您怀疑质量的价格是？" },
      { type: "text", inputType: "number", name: `${name}_cheap`, title: "便宜但仍可接受的价格是？" },
      { type: "text", inputType: "number", name: `${name}_expensive`, title: "贵但仍可接受的价格是？" },
      { type: "text", inputType: "number", name: `${name}_too_expensive`, title: "贵到不会考虑的价格是？" },
    ],
  };
}

export function summarizePsm(rows: Record<string, number>[], prefix = "psm") {
  const mean = (key: string) => rows.reduce((sum, row) => sum + (row[key] || 0), 0) / Math.max(rows.length, 1);
  return {
    lowerBound: Math.round(mean(`${prefix}_cheap`)),
    upperBound: Math.round(mean(`${prefix}_expensive`)),
    stressLow: Math.round(mean(`${prefix}_too_cheap`)),
    stressHigh: Math.round(mean(`${prefix}_too_expensive`)),
  };
}

export function buildAhpQuestion(name: string) {
  return {
    type: "matrixdropdown",
    name,
    title: "AHP 准则两两比较",
    rows: ["外观 vs 功能", "外观 vs 价格", "功能 vs 价格"],
    columns: [{ name: "weight", title: "重要程度", cellType: "rating", rateMin: 1, rateMax: 9 }],
  };
}

export function calculateAhpWeights(values: number[]) {
  const [appearanceFunction = 1, appearancePrice = 1, functionPrice = 1] = values;
  const appearance = appearanceFunction * appearancePrice;
  const feature = (1 / appearanceFunction) * functionPrice;
  const price = (1 / appearancePrice) * (1 / functionPrice);
  const total = appearance + feature + price;
  return {
    appearance: round(appearance / total),
    feature: round(feature / total),
    price: round(price / total),
    consistencyHint: "MVP 使用几何均值近似，生产版需补 CR 一致性检验",
  };
}

export function buildMaxDiffQuestion(name: string) {
  return {
    type: "matrixdropdown",
    name,
    title: "MaxDiff 偏好选择",
    rows: ["静音", "自动清洁", "App 控制", "大容量"],
    columns: [
      { name: "best", title: "最重要", cellType: "boolean" },
      { name: "worst", title: "最不重要", cellType: "boolean" },
    ],
  };
}

export function scoreMaxDiff(rows: { best?: string; worst?: string }[]) {
  const scores: Record<string, number> = {};
  rows.forEach((row) => {
    if (row.best) scores[row.best] = (scores[row.best] || 0) + 1;
    if (row.worst) scores[row.worst] = (scores[row.worst] || 0) - 1;
  });
  return Object.entries(scores).sort((a, b) => b[1] - a[1]);
}

export function buildBrandFunnelQuestion(name: string) {
  return {
    type: "matrix",
    name,
    title: "品牌漏斗",
    rows: ["认知", "熟悉", "考虑", "试用", "购买", "复购"],
    columns: ["是", "否"],
    isRequired: true,
  };
}

export function analyzeBrandFunnel(stages: Record<string, number>) {
  const keys = ["认知", "熟悉", "考虑", "试用", "购买", "复购"];
  return keys.map((key, index) => {
    const previous = index === 0 ? stages[key] : stages[keys[index - 1]];
    return {
      stage: key,
      count: stages[key] || 0,
      conversion: previous ? round((stages[key] || 0) / previous) : 0,
    };
  });
}

export function buildConjointQuestion(name: string) {
  return {
    type: "ranking",
    name,
    title: "请按购买意愿排序以下产品组合",
    choices: [
      "品牌A / App控制 / 299元",
      "品牌B / 自动清洁 / 399元",
      "品牌C / 静音升级 / 499元",
    ],
  };
}

export function buildHeatmapQuestion(name: string) {
  return {
    type: "html",
    name,
    title: "热力图点击题",
    html: "<div data-heatmap-question=\"true\">上传产品图后记录用户点击坐标</div>",
  };
}

export function aggregateHeatmap(points: { x: number; y: number }[], gridSize = 4) {
  const grid = Array.from({ length: gridSize }, () => Array.from({ length: gridSize }, () => 0));
  points.forEach(({ x, y }) => {
    const gx = Math.min(gridSize - 1, Math.max(0, Math.floor(x * gridSize)));
    const gy = Math.min(gridSize - 1, Math.max(0, Math.floor(y * gridSize)));
    grid[gy][gx] += 1;
  });
  return grid;
}

export function analyzeAdvancedQuestion(type: AdvancedQuestionType) {
  const messages: Record<AdvancedQuestionType, string> = {
    KANO: "重点查看魅力型与期望型功能，优先纳入下一轮产品路线。",
    Conjoint: "优先输出属性重要性与最佳组合，用于定价和配置选择。",
    SUS: "SUS 低于 68 说明可用性需要优化，需结合负向题定位问题。",
    BrandFunnel: "关注从认知到考虑、试用到购买两个主要流失节点。",
    PSM: "优先输出可接受价格区间，再与渠道和年龄交叉验证。",
    AHP: "输出权重前需要检查一致性，避免随机判断影响结论。",
    MaxDiff: "按 best-worst 净值排序，识别最强卖点和低价值功能。",
    Heatmap: "聚合点击密度后与设计区域对齐，判断用户视觉关注路径。",
  };
  return messages[type];
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}
