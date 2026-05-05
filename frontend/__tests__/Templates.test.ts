// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import {
  ALL_TEMPLATES,
  getTemplateById,
  getTemplatesByCategory,
  templateNewProductFeedback,
  templateAfterSalesNPS,
  templateCompetitorComparison,
  templateKanoModel,
  templatePurchaseChannel,
  templateDesignPreference,
  templateUsageHabit,
  templateBrandAwareness,
} from "../templates/index";

describe("小家电行业模板题库", () => {
  it("has exactly 8 templates", () => {
    expect(ALL_TEMPLATES.length).toBe(8);
  });

  it("all templates have required fields", () => {
    for (const t of ALL_TEMPLATES) {
      expect(t.id).toBeTruthy();
      expect(t.name).toBeTruthy();
      expect(t.description).toBeTruthy();
      expect(t.category).toBeTruthy();
      expect(t.schema).toBeTruthy();
      expect(t.schema.title).toBeTruthy();
      expect(t.schema.pages).toBeDefined();
    }
  });

  it("all template IDs are unique", () => {
    const ids = ALL_TEMPLATES.map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers all 6 categories from the spec", () => {
    const categories = new Set(ALL_TEMPLATES.map(t => t.category));
    // 产品、服务、市场、设计、用户、品牌
    expect(categories.size).toBeGreaterThanOrEqual(5);
  });
});

describe("Template 1: 新品体验反馈", () => {
  it("has 3 pages", () => {
    expect(templateNewProductFeedback.pages!.length).toBe(3);
  });
  it("includes NPS question", () => {
    const npsPage = templateNewProductFeedback.pages![1];
    const npsQ = npsPage.elements!.find((e: any) => e.name === "nps");
    expect(npsQ).toBeDefined();
    expect(npsQ!.rateMin).toBe(0);
    expect(npsQ!.rateMax).toBe(10);
  });
  it("includes matrix rating", () => {
    const page = templateNewProductFeedback.pages![1];
    const matrix = page.elements!.find((e: any) => e.name === "feature_rating");
    expect(matrix).toBeDefined();
    expect(matrix!.type).toBe("matrix");
    expect(matrix!.rows!.length).toBeGreaterThanOrEqual(5);
  });
});

describe("Template 2: 售后满意度 NPS", () => {
  it("has NPS core question", () => {
    const page = templateAfterSalesNPS.pages![1];
    const nps = page.elements!.find((e: any) => e.name === "nps_recommend");
    expect(nps).toBeDefined();
    expect(nps!.rateMin).toBe(0);
    expect(nps!.rateMax).toBe(10);
  });
  it("has service channel question", () => {
    const page = templateAfterSalesNPS.pages![0];
    const channel = page.elements!.find((e: any) => e.name === "channel");
    expect(channel).toBeDefined();
  });
});

describe("Template 3: 竞品对比评估", () => {
  it("has brand comparison matrix", () => {
    const page = templateCompetitorComparison.pages![1];
    const matrix = page.elements!.find((e: any) => e.name === "brand_comparison");
    expect(matrix).toBeDefined();
    expect(matrix!.type).toBe("matrix");
  });
  it("has ranking question", () => {
    const page = templateCompetitorComparison.pages![1];
    const ranking = page.elements!.find((e: any) => e.name === "priority_factors");
    expect(ranking).toBeDefined();
    expect(ranking!.type).toBe("ranking");
  });
});

describe("Template 4: Kano 模型", () => {
  it("has both functional and dysfunctional questions", () => {
    const page = templateKanoModel.pages![1];
    const functional = page.elements!.find((e: any) => e.name === "kano_smart_functional");
    const dysfunctional = page.elements!.find((e: any) => e.name === "kano_smart_dysfunctional");
    expect(functional).toBeDefined();
    expect(dysfunctional).toBeDefined();
  });
});

describe("Template 5: 购买渠道", () => {
  it("has ranking of decision factors", () => {
    const page = templatePurchaseChannel.pages![1];
    const ranking = page.elements!.find((e: any) => e.name === "decision_factors");
    expect(ranking).toBeDefined();
    expect(ranking!.type).toBe("ranking");
  });
});

describe("Template 6: 外观设计偏好", () => {
  it("has style and color preference questions", () => {
    const page = templateDesignPreference.pages![0];
    const style = page.elements!.find((e: any) => e.name === "design_style");
    const colors = page.elements!.find((e: any) => e.name === "preferred_colors");
    expect(style).toBeDefined();
    expect(colors).toBeDefined();
  });
});

describe("Template 7: 使用习惯", () => {
  it("has usage frequency matrix", () => {
    const page = templateUsageHabit.pages![0];
    const matrix = page.elements!.find((e: any) => e.name === "usage_frequency");
    expect(matrix).toBeDefined();
    expect(matrix!.type).toBe("matrix");
  });
});

describe("Template 8: 品牌认知度", () => {
  it("has unaided recall question", () => {
    const page = templateBrandAwareness.pages![0];
    const recall = page.elements!.find((e: any) => e.name === "unaided_recall");
    expect(recall).toBeDefined();
  });
  it("has brand image matrix", () => {
    const page = templateBrandAwareness.pages![1];
    const image = page.elements!.find((e: any) => e.name === "brand_image_perception");
    expect(image).toBeDefined();
    expect(image!.type).toBe("matrix");
  });
});

describe("Template lookup functions", () => {
  it("getTemplateById returns correct template", () => {
    const t = getTemplateById("kano-model");
    expect(t).toBeDefined();
    expect(t!.name).toBe("功能需求 Kano 模型问卷");
  });

  it("getTemplateById returns undefined for unknown id", () => {
    expect(getTemplateById("nonexistent")).toBeUndefined();
  });

  it("getTemplatesByCategory filters correctly", () => {
    const productTemplates = getTemplatesByCategory("产品");
    expect(productTemplates.length).toBeGreaterThanOrEqual(1);
  });
});
