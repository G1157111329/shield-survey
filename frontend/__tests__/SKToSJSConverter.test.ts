import { describe, it, expect } from "vitest";
import { SKToSJSConverter, TYPE_MAP, COMPATIBILITY } from "../adapter/SKToSJSConverter";
import type { SKSchema } from "../adapter/SKToSJSConverter";

describe("SKToSJSConverter", () => {
  const converter = new SKToSJSConverter();

  it("converts a basic survey with pages", () => {
    const skSchema: SKSchema = {
      id: "survey1",
      title: "测试问卷",
      description: "这是一个测试",
      type: "Survey",
      children: [
        {
          id: "q1",
          type: "Radio",
          title: "您的性别",
          dataSource: [
            { label: "男", value: "male" },
            { label: "女", value: "female" },
          ],
          attribute: { required: true },
        },
        {
          id: "page2",
          type: "Pagination",
          title: "第二页",
        },
        {
          id: "q2",
          type: "Checkbox",
          title: "兴趣爱好",
          dataSource: [
            { label: "阅读", value: "read" },
            { label: "运动", value: "sport" },
            { label: "音乐", value: "music" },
          ],
          attribute: { columns: 2 },
        },
      ],
    };

    const result = converter.convert(skSchema);

    expect(result.title).toBe("测试问卷");
    expect(result.pages.length).toBe(2);
    expect(result.pages[0].elements.length).toBe(1);
    expect(result.pages[0].elements[0].type).toBe("radiogroup");
    expect(result.pages[0].elements[0].name).toBe("q1");
    expect(result.pages[0].elements[0].isRequired).toBe(true);
    expect(result.pages[1].elements.length).toBe(1);
    expect(result.pages[1].elements[0].type).toBe("checkbox");
    expect(result.pages[1].elements[0].colCount).toBe(2);
  });

  it("converts FillBlank with dataType", () => {
    const skSchema: SKSchema = {
      id: "s1",
      type: "Survey",
      children: [
        {
          id: "phone",
          type: "FillBlank",
          title: "手机号",
          attribute: { dataType: "mobile", required: true, placeholder: "请输入手机号" },
        },
        {
          id: "age",
          type: "FillBlank",
          title: "年龄",
          attribute: { dataType: "number" },
        },
      ],
    };

    const result = converter.convert(skSchema);
    const phone = result.pages[0].elements.find(e => e.name === "phone");
    const age = result.pages[0].elements.find(e => e.name === "age");

    expect(phone?.inputType).toBe("tel");
    expect(phone?.placeholder).toBe("请输入手机号");
    expect(age?.inputType).toBe("number");
  });

  it("converts NPS rating", () => {
    const skSchema: SKSchema = {
      id: "s1",
      type: "Survey",
      children: [
        {
          id: "nps1",
          type: "Nps",
          title: "推荐意愿",
          attribute: {
            npsStartNum: 0,
            npsTotalNum: 10,
            npsStart: "不会推荐",
            npsEnd: "极力推荐",
          },
        },
      ],
    };

    const result = converter.convert(skSchema);
    const nps = result.pages[0].elements[0];

    expect(nps.type).toBe("rating");
    expect(nps.rateMin).toBe(0);
    expect(nps.rateMax).toBe(10);
    expect(nps.minRateDescription).toBe("不会推荐");
    expect(nps.maxRateDescription).toBe("极力推荐");
  });

  it("converts Matrix question", () => {
    const skSchema: SKSchema = {
      id: "s1",
      type: "Survey",
      children: [
        {
          id: "matrix1",
          type: "MatrixRadio",
          title: "产品评分",
          row: [
            { id: "r1", title: "外观" },
            { id: "r2", title: "功能" },
          ],
          dataSource: [
            { label: "1分", value: "1" },
            { label: "2分", value: "2" },
            { label: "3分", value: "3" },
          ],
        },
      ],
    };

    const result = converter.convert(skSchema);
    const matrix = result.pages[0].elements[0];

    expect(matrix.type).toBe("matrix");
    expect(matrix.rows).toHaveLength(2);
    expect(matrix.columns).toHaveLength(3);
  });

  it("converts QuestionSet as panel", () => {
    const skSchema: SKSchema = {
      id: "s1",
      type: "Survey",
      children: [
        {
          id: "group1",
          type: "QuestionSet",
          title: "个人信息",
          children: [
            { id: "name", type: "FillBlank", title: "姓名" },
            { id: "age", type: "FillBlank", title: "年龄", attribute: { dataType: "number" } },
          ],
        },
      ],
    };

    const result = converter.convert(skSchema);
    const panel = result.pages[0].elements[0];

    expect(panel.type).toBe("panel");
    expect(panel.name).toBe("group1");
    expect(panel.elements).toHaveLength(2);
    expect(panel.elements![0].type).toBe("text");
    expect(panel.elements![1].type).toBe("text");
  });

  it("converts structural elements (Remark, SplitLine)", () => {
    const skSchema: SKSchema = {
      id: "s1",
      type: "Survey",
      children: [
        { id: "r1", type: "Remark", title: "请仔细阅读" },
        { id: "sl1", type: "SplitLine" },
        { id: "q1", type: "Radio", title: "问题1", dataSource: [{ label: "A", value: "a" }] },
      ],
    };

    const result = converter.convert(skSchema);
    expect(result.pages[0].elements[0].type).toBe("html");
    expect(result.pages[0].elements[1].type).toBe("html");
    expect(result.pages[0].elements[2].type).toBe("radiogroup");
  });

  it("maps all SK question types to SurveyJS types", () => {
    const allTypes = Object.keys(TYPE_MAP);
    expect(allTypes.length).toBeGreaterThanOrEqual(28);

    // All structural types should map to valid SJS types or internal markers
    for (const [skType, sjsType] of Object.entries(TYPE_MAP)) {
      expect(sjsType).toBeTruthy();
      expect(typeof sjsType).toBe("string");
    }
  });

  it("classifies compatibility correctly", () => {
    const direct = Object.entries(COMPATIBILITY).filter(([, v]) => v === "direct");
    const adapt = Object.entries(COMPATIBILITY).filter(([, v]) => v === "adapt");
    const custom = Object.entries(COMPATIBILITY).filter(([, v]) => v === "custom");

    expect(direct.length).toBeGreaterThanOrEqual(20); // ≥57% of 28
    expect(custom.length).toBe(4); // User, Dept, Address, Barcode
  });
});
