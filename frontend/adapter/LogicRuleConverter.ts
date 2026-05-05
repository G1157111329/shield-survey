/**
 * SurveyKing Logic Rules → SurveyJS Conditional Logic Converter
 *
 * 神盾计划 Phase 2
 * 将 SK 的 visibleRule/requiredRule/finishRule/validateRule 转换为 SurveyJS 的 visibleIf/requiredIf/enableIf
 *
 * SK 规则语法（简化版表达式）：
 *   - 简单比较：${q1} = 'value'
 *   - 逻辑组合：${q1} = 'a' and ${q2} != 'b'
 *   - 包含：${q1} contains 'text'
 *   - 非空：${q1} notempty
 *   - 大于/小于：${q1} > 5
 *
 * SurveyJS 条件语法：
 *   - {q1} = 'value'
 *   - {q1} notempty
 *   - {q1} = 'a' and {q2} != 'b'
 */

type SKRuleType = "visibleRule" | "requiredRule" | "finishRule" | "validateRule" | "jumpRule";

export type LogicActionType = "show" | "hide" | "require" | "jump" | "end" | "redirect";

export interface LogicDesignRule {
  id: string;
  name: string;
  when: string;
  action: LogicActionType;
  target?: string;
  url?: string;
  message?: string;
}

/**
 * Convert a SurveyKing rule string to SurveyJS conditional expression
 */
export function convertRule(
  ruleType: SKRuleType,
  ruleExpression: string | undefined
): { visibleIf?: string; requiredIf?: string; enableIf?: string; completeIf?: string } | null {
  if (!ruleExpression || ruleExpression.trim() === "") return null;

  const sjsExpr = convertExpression(ruleExpression);

  switch (ruleType) {
    case "visibleRule":
      return { visibleIf: sjsExpr };
    case "requiredRule":
      return { requiredIf: sjsExpr };
    case "finishRule":
      return { completeIf: sjsExpr };
    case "validateRule":
      // Custom validation - would need onValidate callback, not a simple expression
      // For now, skip expression-based mapping
      return null;
    case "jumpRule":
      // Jump rules in SK can skip to specific pages/questions
      // SurveyJS handles this via visibleIf/enableIf
      return { visibleIf: sjsExpr };
    default:
      return null;
  }
}

export function convertLogicDesignRules(rules: LogicDesignRule[]) {
  return rules.map((rule) => ({
    ...rule,
    expression: convertExpression(rule.when),
  }));
}

export function buildSurveyLogicTriggers(rules: LogicDesignRule[]) {
  return convertLogicDesignRules(rules)
    .filter((rule) => rule.action === "end" || rule.action === "redirect" || rule.action === "jump")
    .map((rule) => {
      if (rule.action === "redirect") {
        return {
          type: "runexpression",
          expression: rule.expression,
          runExpression: `window.location.href = '${rule.url || ""}'`,
          _action: "redirect",
          _message: rule.message,
        };
      }

      if (rule.action === "jump") {
        return {
          type: "skip",
          expression: rule.expression,
          gotoName: rule.target,
          _action: "jump",
          _message: rule.message,
        };
      }

      return {
        type: "complete",
        expression: rule.expression,
        _action: "end",
        _message: rule.message,
      };
    });
}

export function applySurveyLogicRules(
  survey: Record<string, unknown>,
  rules: LogicDesignRule[]
): Record<string, unknown> {
  const triggers = buildSurveyLogicTriggers(rules);
  const redirectRule = rules.find((rule) => rule.action === "redirect" && rule.url);

  return {
    ...survey,
    triggers: [...((survey.triggers as unknown[]) || []), ...triggers],
    navigateToUrlOnCondition: redirectRule
      ? [{ expression: convertExpression(redirectRule.when), url: redirectRule.url }]
      : survey.navigateToUrlOnCondition,
  };
}

/**
 * Convert SK expression syntax to SurveyJS expression syntax
 *
 * Key differences:
 * - SK uses ${qId}, SurveyJS uses {qId}
 * - SK uses single quotes for string values, SurveyJS also uses single quotes
 * - SK 'contains' → SurveyJS 'contains'
 * - SK 'notempty' → SurveyJS 'notempty'
 * - Most operators (=, !=, >, <, >=, <=, and, or, not) are identical
 */
export function convertExpression(skExpr: string): string {
  let result = skExpr;

  // Convert ${qId} → {qId}
  result = result.replace(/\$\{([^}]+)\}/g, "{$1}");

  // SK-specific function mappings
  // SK uses "checked" for checkbox contains, SJS uses "contains"
  // Actually both support "contains" so no conversion needed

  // SK uses "unchecked" for not contains
  result = result.replace(/\bunchecked\b/gi, "not contains");

  // SK uses "answered" synonym for "notempty"
  result = result.replace(/\banswered\b/gi, "notempty");

  // SK uses "unanswered" for empty
  result = result.replace(/\bunanswered\b/gi, "empty");

  // SK uses "lengthOf" for array length
  // SurveyJS: {q1}.length
  result = result.replace(/lengthOf\(\{([^}]+)\}\)/gi, "{$1}.length");

  return result;
}

/**
 * Apply all logic rules from SK attribute to a SurveyJS element
 */
export function applyLogicRules(
  attr: {
    visibleRule?: string;
    requiredRule?: string;
    finishRule?: string;
    validateRule?: string;
    jumpRule?: string;
  },
  element: Record<string, unknown>
): void {
  const rules: [SKRuleType, string | undefined][] = [
    ["visibleRule", attr.visibleRule],
    ["requiredRule", attr.requiredRule],
    ["finishRule", attr.finishRule],
    ["validateRule", attr.validateRule],
    ["jumpRule", attr.jumpRule],
  ];

  for (const [ruleType, expr] of rules) {
    const result = convertRule(ruleType, expr);
    if (result) {
      Object.assign(element, result);
    }
  }
}

/**
 * Convert SK calculate rule to SurveyJS expression
 *
 * SK: ${q1} + ${q2} (arithmetic on question values)
 * SJS: {q1} + {q2} (same syntax, used in expression question type)
 */
export function convertCalculateRule(
  calculateExpression: string | undefined
): string | null {
  if (!calculateExpression) return null;
  return convertExpression(calculateExpression);
}

/**
 * Convert SK checkedRule (auto-check options based on condition)
 * Returns a map of choice values to their visibility conditions
 */
export function convertCheckedRule(
  checkedRule: string | undefined
): Map<string, string> | null {
  if (!checkedRule) return null;

  const result = new Map<string, string>();

  // SK format: "choiceId1: ${q1} = 'yes', choiceId2: ${q2} = 'no'"
  const pairs = checkedRule.split(",").map(s => s.trim());
  for (const pair of pairs) {
    const [choiceId, condition] = pair.split(":").map(s => s.trim());
    if (choiceId && condition) {
      result.set(choiceId, convertExpression(condition));
    }
  }

  return result;
}
