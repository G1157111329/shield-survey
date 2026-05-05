import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOGIC_DESIGN_RULES,
  buildCompletionRedirect,
  buildDateTimeQuestion,
  buildEncryptedLink,
  buildQRCodeCells,
  buildSliderQuestion,
  getP0QuestionTypes,
} from "../features/phase-two";
import { SKToSJSConverter, type SKSchema } from "../adapter/SKToSJSConverter";
import { applySurveyLogicRules, buildSurveyLogicTriggers } from "../adapter/LogicRuleConverter";
import {
  aggregateHeatmap,
  analyzeAdvancedQuestion,
  analyzeBrandFunnel,
  calculateAhpWeights,
  calculateSusScore,
  classifyKano,
  scoreMaxDiff,
  summarizePsm,
} from "../features/advanced-question-models";
import { buildFullSurveyCrossTable, summarizeCrossTable } from "../features/cross-table";

describe("Phase 2 P0 features", () => {
  it("builds deterministic encrypted short links", () => {
    const config = {
      projectId: "p1",
      baseUrl: "https://survey.example.com/",
      expiresInHours: 72,
      maxUses: 100,
      requireOpenId: true,
      redirectUrl: "https://example.com/thanks",
    };

    expect(buildEncryptedLink(config).url).toBe(buildEncryptedLink(config).url);
    expect(buildEncryptedLink(config).url).toMatch(/^https:\/\/survey\.example\.com\/s\//);
  });

  it("creates QR-like cell grids with finder patterns", () => {
    const cells = buildQRCodeCells("https://survey.example.com/s/test", 25);
    expect(cells).toHaveLength(25);
    expect(cells[0][0]).toBe(true);
    expect(cells[6][6]).toBe(true);
  });

  it("exposes P0 date time and slider question types", () => {
    const labels = getP0QuestionTypes().map((item) => item.label);
    expect(labels).toContain("日期时间");
    expect(labels).toContain("滑块题");
    expect(labels).toContain("联合分析");
    expect(labels).toContain("品牌漏斗");
  });

  it("builds SurveyJS-compatible date time and slider questions", () => {
    expect(buildDateTimeQuestion().inputType).toBe("datetime-local");
    expect(buildSliderQuestion().inputType).toBe("range");
  });

  it("builds completion redirect config", () => {
    expect(buildCompletionRedirect("https://example.com/thanks")).toEqual({
      completedHtml: "提交成功，正在跳转...",
      navigateToUrl: "https://example.com/thanks",
    });
  });

  it("converts SK DateTime and Slider nodes", () => {
    const schema: SKSchema = {
      id: "survey",
      type: "Survey",
      children: [
        { id: "dt", type: "DateTime", title: "体验时间" },
        { id: "slider", type: "Slider", title: "价格接受度" },
      ],
    };
    const result = new SKToSJSConverter().convert(schema);

    expect(result.pages[0].elements[0].inputType).toBe("datetime-local");
    expect(result.pages[0].elements[1].inputType).toBe("range");
  });

  it("builds end and redirect triggers from visual logic design rules", () => {
    const triggers = buildSurveyLogicTriggers(DEFAULT_LOGIC_DESIGN_RULES);
    expect(triggers.map((trigger) => trigger.type)).toEqual(["complete", "runexpression"]);
    const survey = applySurveyLogicRules({ pages: [] }, DEFAULT_LOGIC_DESIGN_RULES);
    expect(Array.isArray(survey.triggers)).toBe(true);
    expect(survey.navigateToUrlOnCondition).toEqual([
      { expression: "{nps} >= 9 and {satisfaction} >= 4", url: "https://yourbrand.com/vip-research" },
    ]);
  });

  it("attaches visual logic design rules during SK conversion", () => {
    const schema: SKSchema = {
      id: "survey",
      type: "Survey",
      logicDesignRules: DEFAULT_LOGIC_DESIGN_RULES,
      children: [{ id: "age", type: "Radio", title: "年龄", dataSource: [{ label: "18岁以下", value: "18岁以下" }] }],
    };
    const result = new SKToSJSConverter().convert(schema);
    expect(result.triggers).toBeDefined();
    expect(result.navigateToUrlOnCondition).toBeDefined();
  });
});

describe("advanced question analysis", () => {
  it("classifies KANO and calculates SUS", () => {
    expect(classifyKano("很喜欢", "很不喜欢")).toBe("期望型");
    expect(calculateSusScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
  });

  it("summarizes PSM, AHP, MaxDiff, funnel and heatmap", () => {
    expect(summarizePsm([{ psm_cheap: 199, psm_expensive: 399, psm_too_cheap: 99, psm_too_expensive: 599 }])).toEqual({
      lowerBound: 199,
      upperBound: 399,
      stressLow: 99,
      stressHigh: 599,
    });
    expect(calculateAhpWeights([3, 5, 2]).appearance).toBeGreaterThan(0.5);
    expect(scoreMaxDiff([{ best: "静音", worst: "价格" }])[0][0]).toBe("静音");
    expect(analyzeBrandFunnel({ 认知: 100, 熟悉: 80, 考虑: 40, 试用: 20, 购买: 10, 复购: 5 })[1].conversion).toBe(0.8);
    expect(aggregateHeatmap([{ x: 0.1, y: 0.1 }], 4)[0][0]).toBe(1);
    expect(analyzeAdvancedQuestion("KANO")).toContain("魅力型");
  });
});

describe("full-survey cross table", () => {
  it("crosses selected headers with all non-header questions", () => {
    const result = buildFullSurveyCrossTable(
      [
        { id: "1", age: "25-34", gender: "女", nps: 9, channel: "微信" },
        { id: "2", age: "25-34", gender: "女", nps: 8, channel: "短链" },
        { id: "3", age: "35-44", gender: "男", nps: 6, channel: "微信" },
      ],
      { headerQuestionIds: ["age", "gender"], analysisQuestionIds: [] }
    );

    expect(result.headers).toContain("age:25-34 / gender:女");
    expect(result.questionIds).toEqual(["nps", "channel"]);
    expect(summarizeCrossTable(result)).toContain("样本最多");
  });
});
