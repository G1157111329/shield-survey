import type { LogicDesignRule } from "../adapter/LogicRuleConverter";

export interface LaunchConfig {
  projectId: string;
  baseUrl: string;
  expiresInHours: number;
  maxUses: number;
  requireOpenId: boolean;
  redirectUrl?: string;
}

export const DEFAULT_LOGIC_DESIGN_RULES: LogicDesignRule[] = [
  {
    id: "end-low-fit",
    name: "低匹配用户结束问卷",
    when: "${age} = '18岁以下'",
    action: "end",
    message: "感谢参与，本问卷暂不面向该年龄段。",
  },
  {
    id: "redirect-high-value",
    name: "高价值用户跳转私域承接页",
    when: "${nps} >= 9 and ${satisfaction} >= 4",
    action: "redirect",
    url: "https://yourbrand.com/vip-research",
    message: "提交后进入深访报名页。",
  },
];

export interface GeneratedLink {
  token: string;
  url: string;
  expiresAt: string;
}

export function getP0QuestionTypes() {
  return [
    { label: "单选题", note: "基础" },
    { label: "多选题", note: "基础" },
    { label: "填空题", note: "基础" },
    { label: "矩阵题", note: "基础" },
    { label: "日期时间", note: "P0 新增" },
    { label: "滑块题", note: "P0 新增" },
    { label: "KANO", note: "高级模型" },
    { label: "联合分析", note: "高级模型" },
    { label: "SUS", note: "高级模型" },
    { label: "品牌漏斗", note: "高级模型" },
    { label: "PSM", note: "高级模型" },
    { label: "AHP", note: "高级模型" },
    { label: "MaxDiff", note: "高级模型" },
    { label: "热力图", note: "高级模型" },
  ];
}

export function buildEncryptedLink(config: LaunchConfig): GeneratedLink {
  const expiresAt = new Date(Date.now() + config.expiresInHours * 60 * 60 * 1000).toISOString();
  const payload = [
    config.projectId,
    config.expiresInHours,
    config.maxUses,
    config.requireOpenId ? "openid" : "public",
    config.redirectUrl || "",
  ].join("|");
  const token = stableToken(payload);
  const url = `${config.baseUrl.replace(/\/$/, "")}/s/${token}`;
  return { token, url, expiresAt };
}

export function buildQRCodeCells(input: string, size = 25): boolean[][] {
  const normalizedSize = Math.max(21, size + (size % 2 === 0 ? 1 : 0));
  const cells = Array.from({ length: normalizedSize }, () => Array.from({ length: normalizedSize }, () => false));
  const seed = hash(input);

  drawFinder(cells, 0, 0);
  drawFinder(cells, normalizedSize - 7, 0);
  drawFinder(cells, 0, normalizedSize - 7);

  for (let y = 0; y < normalizedSize; y++) {
    for (let x = 0; x < normalizedSize; x++) {
      if (isFinderArea(x, y, normalizedSize)) continue;
      const bit = (seed + x * 31 + y * 17 + x * y * 7) % 11;
      cells[y][x] = bit === 0 || bit === 3 || bit === 7;
    }
  }

  return cells;
}

export function buildDateTimeQuestion(name = "visit_time") {
  return {
    type: "text",
    name,
    title: "请选择体验时间",
    inputType: "datetime-local",
    isRequired: true,
  };
}

export function buildSliderQuestion(name = "price_acceptance") {
  return {
    type: "text",
    name,
    title: "您可接受的价格区间",
    inputType: "range",
    min: 99,
    max: 999,
    step: 10,
    defaultValue: 299,
  };
}

export function buildCompletionRedirect(redirectUrl?: string) {
  return redirectUrl
    ? { completedHtml: "提交成功，正在跳转...", navigateToUrl: redirectUrl }
    : { completedHtml: "提交成功，感谢参与。" };
}

export function exportRowsAsCsv(rows: Record<string, unknown>[], filename: string) {
  const csv = serializeRows(rows);
  downloadBlob(csv, filename, "text/csv;charset=utf-8");
}

export function exportRowsAsExcel(rows: Record<string, unknown>[], filename: string) {
  const html = [
    "<html><head><meta charset=\"UTF-8\"></head><body><table>",
    serializeRows(rows, "html"),
    "</table></body></html>",
  ].join("");
  downloadBlob(html, filename, "application/vnd.ms-excel;charset=utf-8");
}

function serializeRows(rows: Record<string, unknown>[], mode: "csv" | "html" = "csv") {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);

  if (mode === "html") {
    const head = `<tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>`;
    const body = rows
      .map((row) => `<tr>${headers.map((h) => `<td>${escapeHtml(String(row[h] ?? ""))}</td>`).join("")}</tr>`)
      .join("");
    return head + body;
  }

  const lines = [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => csvCell(row[h])).join(",")),
  ];
  return lines.join("\n");
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, "\"\"")}"` : text;
}

function downloadBlob(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function stableToken(input: string) {
  return hash(input).toString(16).padStart(8, "0").slice(0, 8);
}

function hash(input: string) {
  let value = 2166136261;
  for (let i = 0; i < input.length; i++) {
    value ^= input.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

function drawFinder(cells: boolean[][], startX: number, startY: number) {
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 7; x++) {
      const outer = x === 0 || x === 6 || y === 0 || y === 6;
      const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
      cells[startY + y][startX + x] = outer || inner;
    }
  }
}

function isFinderArea(x: number, y: number, size: number) {
  return (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
