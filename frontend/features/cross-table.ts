export interface CrossTableConfig {
  headerQuestionIds: string[];
  analysisQuestionIds: string[];
}

export interface CrossTableCell {
  header: string;
  questionId: string;
  count: number;
  percent: number;
  values: Record<string, number>;
}

export interface CrossTableResult {
  headers: string[];
  questionIds: string[];
  cells: CrossTableCell[];
}

export function buildFullSurveyCrossTable(
  rows: Record<string, unknown>[],
  config: CrossTableConfig
): CrossTableResult {
  const questionIds = config.analysisQuestionIds.length > 0
    ? config.analysisQuestionIds
    : inferQuestionIds(rows, config.headerQuestionIds);
  const headers = Array.from(new Set(rows.map((row) => buildHeaderKey(row, config.headerQuestionIds))));

  const cells = headers.flatMap((header) => {
    const scopedRows = rows.filter((row) => buildHeaderKey(row, config.headerQuestionIds) === header);
    return questionIds.map((questionId) => {
      const values = countValues(scopedRows, questionId);
      const count = Object.values(values).reduce((sum, value) => sum + value, 0);
      return {
        header,
        questionId,
        count,
        percent: rows.length ? round(count / rows.length) : 0,
        values,
      };
    });
  });

  return { headers, questionIds, cells };
}

export function buildHeaderKey(row: Record<string, unknown>, headerQuestionIds: string[]) {
  return headerQuestionIds.map((id) => `${id}:${formatValue(row[id])}`).join(" / ");
}

export function summarizeCrossTable(result: CrossTableResult) {
  const strongest = [...result.cells].sort((a, b) => b.count - a.count)[0];
  if (!strongest) return "暂无可分析交叉表数据。";
  return `样本最多的表头组合是 ${strongest.header}，在 ${strongest.questionId} 上累计 ${strongest.count} 条回答；建议优先查看该人群在全问卷中的差异项。`;
}

function inferQuestionIds(rows: Record<string, unknown>[], headerQuestionIds: string[]) {
  const keys = new Set<string>();
  rows.forEach((row) => Object.keys(row).forEach((key) => keys.add(key)));
  return Array.from(keys).filter((key) => !headerQuestionIds.includes(key) && key !== "id");
}

function countValues(rows: Record<string, unknown>[], questionId: string) {
  const values: Record<string, number> = {};
  rows.forEach((row) => {
    const raw = row[questionId];
    const answers = Array.isArray(raw) ? raw : [raw];
    answers.forEach((answer) => {
      const key = formatValue(answer);
      values[key] = (values[key] || 0) + 1;
    });
  });
  return values;
}

function formatValue(value: unknown) {
  if (value === undefined || value === null || value === "") return "未答";
  return String(value);
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}
