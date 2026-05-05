import { describe, it, expect } from "vitest";
import { SKToSJSConverter, convertAnswerToSK } from "../adapter/SKToSJSConverter";
import { applyLogicRules } from "../adapter/LogicRuleConverter";
import type { SKSchema } from "../adapter/SKToSJSConverter";

/**
 * End-to-end integration test
 * Simulates a real SK survey → SurveyJS rendering pipeline
 */
describe("E2E: SK Survey → SurveyJS Pipeline", () => {
  const converter = new SKToSJSConverter();

  it("converts a complete small-appliance survey", () => {
    const skSurvey: SKSchema = {
      id: "survey_ha_001",
      title: "电饭煲用户体验调查",
      description: "感谢您参与本次调查",
      type: "Survey",
      children: [
        // Page 1: 基本信息
        {
          id: "q_gender",
          type: "Radio",
          title: "您的性别",
          dataSource: [
            { label: "男", value: "male" },
            { label: "女", value: "female" },
          ],
          attribute: { required: true },
        },
        {
          id: "q_age",
          type: "Select",
          title: "年龄段",
          dataSource: [
            { label: "18-24岁", value: "18-24" },
            { label: "25-34岁", value: "25-34" },
            { label: "35-44岁", value: "35-44" },
            { label: "45岁以上", value: "45+" },
          ],
          attribute: { required: true },
        },
        {
          id: "page2",
          type: "Pagination",
          title: "产品体验",
        },
        // Page 2: 产品评价
        {
          id: "q_satisfaction",
          type: "Score",
          title: "整体满意度",
          attribute: { required: true },
        },
        {
          id: "q_nps",
          type: "Nps",
          title: "推荐意愿(NPS)",
          attribute: {
            npsStartNum: 0,
            npsTotalNum: 10,
            npsStart: "不会推荐",
            npsEnd: "极力推荐",
          },
        },
        {
          id: "q_matrix",
          type: "MatrixRadio",
          title: "分项评分",
          row: [
            { id: "r_look", title: "外观设计" },
            { id: "r_func", title: "功能实用性" },
            { id: "r_ease", title: "操作便捷性" },
          ],
          dataSource: [
            { label: "1分", value: "1" },
            { label: "2分", value: "2" },
            { label: "3分", value: "3" },
            { label: "4分", value: "4" },
            { label: "5分", value: "5" },
          ],
        },
        // Conditional question: only shown if satisfaction ≤ 3
        {
          id: "q_improve",
          type: "Textarea",
          title: "您认为最需要改进的地方是？",
          attribute: {
            visibleRule: "${q_satisfaction} <= 3",
            placeholder: "请输入您的建议...",
          },
        },
        {
          id: "page3",
          type: "Pagination",
          title: "详细信息",
        },
        // Page 3: 详细反馈
        {
          id: "q_features",
          type: "Checkbox",
          title: "您最看重哪些功能（多选）",
          dataSource: [
            { label: "预约功能", value: "timer" },
            { label: "保温功能", value: "keepwarm" },
            { label: "多种烹饪模式", value: "modes" },
            { label: "内胆材质", value: "liner" },
            { label: "智能APP控制", value: "app" },
          ],
          attribute: { columns: 2 },
        },
        {
          id: "q_rank",
          type: "Checkbox",
          title: "购买渠道偏好排名",
          dataSource: [
            { label: "京东", value: "jd" },
            { label: "淘宝/天猫", value: "tb" },
            { label: "拼多多", value: "pdd" },
            { label: "线下门店", value: "offline" },
          ],
        },
        {
          id: "q_photo",
          type: "Upload",
          title: "上传产品照片（可选）",
          attribute: {
            fileAccept: "image/*",
            maxFileCount: 3,
            maxFileSize: 5,
          },
        },
        {
          id: "q_comment",
          type: "Textarea",
          title: "其他建议",
          attribute: { rows: 4 },
        },
        // Remark (non-data element)
        {
          id: "remark1",
          type: "Remark",
          title: "您的反馈将帮助我们改进产品，感谢参与！",
        },
      ],
    };

    const result = converter.convert(skSurvey);

    // Verify structure
    expect(result.title).toBe("电饭煲用户体验调查");
    expect(result.pages.length).toBe(3);

    // Page 1
    expect(result.pages[0].elements.length).toBe(2);
    expect(result.pages[0].elements[0].type).toBe("radiogroup");
    expect(result.pages[0].elements[0].isRequired).toBe(true);
    expect(result.pages[0].elements[1].type).toBe("dropdown");

    // Page 2
    expect(result.pages[1].elements.length).toBe(4);
    expect(result.pages[1].elements[0].type).toBe("rating"); // Score
    expect(result.pages[1].elements[1].type).toBe("rating"); // NPS
    expect(result.pages[1].elements[1].rateMin).toBe(0);
    expect(result.pages[1].elements[1].rateMax).toBe(10);
    expect(result.pages[1].elements[2].type).toBe("matrix"); // MatrixRadio

    // Conditional question with visibleIf
    expect(result.pages[1].elements[3].type).toBe("comment");
    expect(result.pages[1].elements[3].visibleIf).toBe("{q_satisfaction} <= 3");
    expect(result.pages[1].elements[3].placeholder).toBe("请输入您的建议...");

    // Page 3
    expect(result.pages[2].elements.length).toBe(5);
    expect(result.pages[2].elements[0].type).toBe("checkbox"); // features
    expect(result.pages[2].elements[0].colCount).toBe(2);
    expect(result.pages[2].elements[1].type).toBe("checkbox"); // rank
    expect(result.pages[2].elements[2].type).toBe("file");     // upload
    expect(result.pages[2].elements[3].type).toBe("comment");  // comment
    expect(result.pages[2].elements[4].type).toBe("html");     // remark

    // Verify question names are preserved
    const allNames = result.pages.flatMap(p => p.elements.map(e => e.name));
    expect(allNames).toContain("q_gender");
    expect(allNames).toContain("q_nps");
    expect(allNames).toContain("q_improve");
  });

  it("converts answer data back to SK format with openid", () => {
    const surveyData = {
      q_gender: "male",
      q_age: "25-34",
      q_satisfaction: 4,
      q_nps: 8,
    };

    const skAnswer = convertAnswerToSK(surveyData, "wx_openid_abc123");

    expect(skAnswer.q_gender).toBe("male");
    expect(skAnswer.openid).toBe("wx_openid_abc123");
  });

  it("handles QuestionSet with nested children", () => {
    const skSurvey: SKSchema = {
      id: "s1",
      type: "Survey",
      children: [
        {
          id: "group_personal",
          type: "QuestionSet",
          title: "个人信息",
          children: [
            {
              id: "name",
              type: "FillBlank",
              title: "姓名",
              attribute: { required: true },
            },
            {
              id: "phone",
              type: "FillBlank",
              title: "手机号",
              attribute: { dataType: "mobile" },
            },
          ],
        },
        {
          id: "feedback",
          type: "Textarea",
          title: "反馈",
        },
      ],
    };

    const result = converter.convert(skSurvey);
    expect(result.pages[0].elements.length).toBe(2);

    // Panel
    const panel = result.pages[0].elements[0];
    expect(panel.type).toBe("panel");
    expect(panel.elements).toHaveLength(2);
    expect(panel.elements![0].type).toBe("text");
    expect(panel.elements![0].inputType).toBeUndefined(); // default text
    expect(panel.elements![1].inputType).toBe("tel");      // mobile

    // Non-panel question
    expect(result.pages[0].elements[1].type).toBe("comment");
  });

  it("applies logic rules from SK attribute to SurveyJS element", () => {
    const element: Record<string, unknown> = { type: "text", name: "q2" };

    applyLogicRules(
      {
        visibleRule: "${q1} = 'yes'",
        requiredRule: "${q3} notempty",
      },
      element
    );

    expect(element.visibleIf).toBe("{q1} = 'yes'");
    expect(element.requiredIf).toBe("{q3} notempty");
  });
});
