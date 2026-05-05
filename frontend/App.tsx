import { useEffect, useRef, useState } from "react";
import * as Survey from "survey-core";
import "survey-core/survey-core.css";

// SurveyKing QuestionType → SurveyJS type mapping
const SK_TO_SURVEYJS_MAP: Record<string, string> = {
  // 基础题型
  FillBlank: "text",           // 填空 → text
  Textarea: "comment",         // 多行文本 → comment
  MultipleBlank: "multipletext", // 多项填空 → multipletext
  Signature: "signaturepad",   // 签名 → signaturepad
  Score: "rating",             // 评分 → rating
  Radio: "radiogroup",         // 单选 → radiogroup
  Checkbox: "checkbox",        // 多选 → checkbox
  Select: "dropdown",          // 下拉 → dropdown
  Cascader: "dropdown",        // 级联 → dropdown (需自定义)
  Upload: "file",              // 上传 → file
  Nps: "rating",               // NPS → rating (0-10)
  HorzBlank: "text",           // 横向填空 → text
  Address: "text",             // 地址 → text (需自定义)
  Barcode: "text",             // 条码 → text (需自定义)
  Judge: "boolean",            // 判断 → boolean
  RichText: "html",            // 富文本 → html
  // 矩阵题型
  MatrixAuto: "matrixdropdown",    // 自动矩阵 → matrixdropdown
  MatrixRadio: "matrix",           // 矩阵单选 → matrix
  MatrixCheckbox: "matrixdropdown", // 矩阵多选 → matrixdropdown
  MatrixFillBlank: "matrixdropdown", // 矩阵填空 → matrixdropdown
  MatrixScore: "matrixdropdown",    // 矩阵评分 → matrixdropdown
  MatrixNps: "matrix",             // 矩阵NPS → matrix
  // 结构型
  Survey: "page",               // 问卷 → page
  QuestionSet: "panel",         // 题组 → panel
  Pagination: "page",           // 分页 → page
  Remark: "html",               // 备注 → html
  SplitLine: "html",            // 分割线 → html
  Option: "html",               // 选项说明 → html
  User: "text",                 // 用户选择 → text (需自定义)
  Dept: "text",                 // 部门选择 → text (需自定义)
  RandomSurvey: "panel",        // 随机问题 → panel
};

// 小家电行业示例问卷
const SAMPLE_SURVEY: Survey.SurveyModel = {
  title: "小家电产品体验反馈",
  description: "感谢您参与本次调查，预计耗时3分钟",
  pages: [
    {
      name: "page1",
      title: "基本信息",
      elements: [
        {
          type: "radiogroup",
          name: "gender",
          title: "您的性别",
          choices: ["男", "女"],
          isRequired: true,
        },
        {
          type: "dropdown",
          name: "age",
          title: "您的年龄段",
          choices: ["18-24岁", "25-34岁", "35-44岁", "45-54岁", "55岁以上"],
          isRequired: true,
        },
        {
          type: "checkbox",
          name: "channels",
          title: "您通过哪些渠道了解小家电产品（可多选）",
          choices: ["电商平台", "社交媒体", "线下门店", "朋友推荐", "短视频平台", "其他"],
          isRequired: true,
        },
      ],
    },
    {
      name: "page2",
      title: "产品体验",
      elements: [
        {
          type: "rating",
          name: "satisfaction",
          title: "您对产品整体满意度",
          rateMin: 1,
          rateMax: 5,
          minRateDescription: "非常不满意",
          maxRateDescription: "非常满意",
          isRequired: true,
        },
        {
          type: "rating",
          name: "nps",
          title: "您有多大可能向朋友推荐该产品（NPS）",
          rateMin: 0,
          rateMax: 10,
          minRateDescription: "完全不可能",
          maxRateDescription: "极力推荐",
          isRequired: true,
        },
        {
          type: "matrix",
          name: "feature_rating",
          title: "请对以下产品特性评分",
          rows: ["外观设计", "功能实用性", "操作便捷性", "噪音控制", "价格合理性"],
          columns: ["1分", "2分", "3分", "4分", "5分"],
          isRequired: true,
        },
        {
          type: "ranking",
          name: "priority",
          title: "请按重要性排序",
          choices: ["价格", "质量", "外观", "功能", "品牌"],
          isRequired: true,
        },
      ],
    },
    {
      name: "page3",
      title: "详细反馈",
      elements: [
        {
          type: "comment",
          name: "suggestions",
          title: "您对产品有什么改进建议？",
          placeholder: "请输入您的建议...",
        },
        {
          type: "boolean",
          name: "repurchase",
          title: "您是否会再次购买该品牌的产品？",
          labelTrue: "会",
          labelFalse: "不会",
        },
        {
          type: "file",
          name: "photo",
          title: "上传产品照片（可选）",
          maxSize: 5242880,
          acceptedTypes: "image/*",
        },
      ],
    },
  ],
  showProgressBar: "top",
  progressBarType: "pages",
  completeText: "提交问卷",
  pagePrevText: "上一页",
  pageNextText: "下一页",
};

function App() {
  const surveyRef = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [typeMap, setTypeMap] = useState(false);

  useEffect(() => {
    if (!surveyRef.current) return;

    const survey = new Survey.SurveyModel(SAMPLE_SURVEY as any);

    // 主题配置 - 极简风格参考 Formbricks
    survey.applyTheme({
      cssVariables: {
        "--sjs-font-family": "system-ui, -apple-system, sans-serif",
        "--sjs-general-backcolor": "#ffffff",
        "--sjs-general-forecolor": "#1a1a1a",
        "--sjs-primary-backcolor": "#4f46e5",
        "--sjs-primary-forecolor": "#ffffff",
        "--sjs-corner-radius": "8px",
      },
    });

    survey.onComplete.add((sender) => {
      setResult(sender.data);
    });

    survey.render(surveyRef.current);

    return () => {
      if (surveyRef.current) {
        surveyRef.current.innerHTML = "";
      }
    };
  }, []);

  if (result) {
    return (
      <div style={{ maxWidth: 640, margin: "0 auto", padding: 24 }}>
        <h2>✅ 问卷提交成功</h2>
        <pre style={{
          background: "#f5f5f5",
          padding: 16,
          borderRadius: 8,
          fontSize: 13,
          overflow: "auto",
        }}>
          {JSON.stringify(result, null, 2)}
        </pre>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: 24 }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
      }}>
        <h1 style={{ fontSize: 18, margin: 0 }}>
          🛡️ 神盾问卷 — SurveyJS Core 渲染验证
        </h1>
        <button
          onClick={() => setTypeMap(!typeMap)}
          style={{
            padding: "4px 12px",
            fontSize: 12,
            background: "#4f46e5",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            cursor: "pointer",
          }}
        >
          {typeMap ? "隐藏映射" : "题型映射表"}
        </button>
      </div>

      {typeMap && (
        <div style={{
          background: "#f8f9fa",
          padding: 16,
          borderRadius: 8,
          marginBottom: 16,
          fontSize: 12,
        }}>
          <h3 style={{ fontSize: 14, marginTop: 0 }}>
            SurveyKing → SurveyJS 题型映射
          </h3>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>SK 题型</th>
                <th style={thStyle}>SurveyJS 类型</th>
                <th style={thStyle}>兼容性</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(SK_TO_SURVEYJS_MAP).map(([sk, sjs]) => (
                <tr key={sk}>
                  <td style={tdStyle}>{sk}</td>
                  <td style={tdStyle}><code>{sjs}</code></td>
                  <td style={tdStyle}>
                    {sk === sjs ? "✅ 直映" :
                     ["Cascader", "Address", "Barcode", "User", "Dept"].includes(sk) ? "⚠️ 需定制" :
                     "✅ 映射"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div ref={surveyRef} />
    </div>
  );
}

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "4px 8px",
  borderBottom: "1px solid #ddd",
  fontWeight: 600,
};

const tdStyle: React.CSSProperties = {
  padding: "4px 8px",
  borderBottom: "1px solid #eee",
};

export default App;
