import { useMemo, useState } from "react";
import "./App.css";
import { ALL_TEMPLATES, type SurveyTemplate } from "./templates";
import {
  DEFAULT_LOGIC_DESIGN_RULES,
  buildEncryptedLink,
  buildQRCodeCells,
  exportRowsAsExcel,
  exportRowsAsCsv,
  getP0QuestionTypes,
  type LaunchConfig,
} from "./features/phase-two";
import {
  ADVANCED_QUESTION_DEFINITIONS,
  analyzeAdvancedQuestion,
} from "./features/advanced-question-models";
import { buildFullSurveyCrossTable, summarizeCrossTable } from "./features/cross-table";

type ViewKey = "workspace" | "create" | "editor" | "preview" | "launch" | "analytics";

const navItems: { key: ViewKey; label: string }[] = [
  { key: "workspace", label: "工作台" },
  { key: "create", label: "新建问卷" },
  { key: "editor", label: "问卷设计" },
  { key: "preview", label: "答题预览" },
  { key: "launch", label: "问卷发布" },
  { key: "analytics", label: "数据分析" },
];

const answerRows = [
  { id: "A0001", channel: "微信", age: "25-34", gender: "女", nps: 9, satisfaction: 5, kano_remote: "魅力型", price: 399 },
  { id: "A0002", channel: "短链", age: "35-44", gender: "男", nps: 7, satisfaction: 4, kano_remote: "期望型", price: 499 },
  { id: "A0003", channel: "二维码", age: "18-24", gender: "女", nps: 8, satisfaction: 4, kano_remote: "必备型", price: 299 },
];

const launchConfig: LaunchConfig = {
  projectId: "new-product-feedback",
  baseUrl: "https://survey.yourbrand.com",
  expiresInHours: 72,
  maxUses: 500,
  requireOpenId: true,
  redirectUrl: "https://yourbrand.com/thanks",
};

function App() {
  const [activeView, setActiveView] = useState<ViewKey>("workspace");
  const [selectedTemplate, setSelectedTemplate] = useState<SurveyTemplate>(ALL_TEMPLATES[0]!);
  const [selectedQuestion, setSelectedQuestion] = useState("KANO");
  const [surveyTitle, setSurveyTitle] = useState("新品体验反馈问卷");
  const [publishState, setPublishState] = useState<"draft" | "published">("draft");
  const [addedQuestions, setAddedQuestions] = useState<string[]>(["年龄段", "整体满意度", "KANO 功能需求"]);

  const shareLink = useMemo(() => buildEncryptedLink(launchConfig), []);
  const qrCells = useMemo(() => buildQRCodeCells(shareLink.url, 25), [shareLink.url]);
  const p0QuestionTypes = useMemo(() => getP0QuestionTypes(), []);

  return (
    <div className="app-shell">
      <aside className="side-nav">
        <div className="brand-lockup">
          <div className="brand-mark">S</div>
          <div>
            <strong>神盾问卷</strong>
            <span>SurveyKing 增强版</span>
          </div>
        </div>

        <nav className="primary-nav" aria-label="主导航">
          {navItems.map((item) => (
            <button
              key={item.key}
              className={activeView === item.key ? "is-active" : ""}
              onClick={() => setActiveView(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="readme-brief">
          <span>项目状态</span>
          <strong>Phase 0-5 完成</strong>
          <p>Phase 6 分析端推进中，阶段二优先补齐腾讯问卷式编辑体验与 P0 投放能力。</p>
        </div>
      </aside>

      <main className="main-surface">
        <header className="top-bar">
          <div>
            <span className="eyebrow">私有化企业问卷系统</span>
            <h1>{getTitle(activeView)}</h1>
          </div>
          <div className="top-actions">
            <button className="ghost-button" onClick={() => setActiveView("preview")}>预览</button>
            <button className="primary-button" onClick={() => setActiveView("launch")}>发布问卷</button>
          </div>
        </header>

        {activeView === "workspace" && (
          <WorkspaceView
            selectedTemplate={selectedTemplate}
            onSelectTemplate={setSelectedTemplate}
            onNavigate={setActiveView}
          />
        )}

        {activeView === "create" && (
          <CreateSurveyView
            selectedTemplate={selectedTemplate}
            surveyTitle={surveyTitle}
            onTitleChange={setSurveyTitle}
            onSelectTemplate={setSelectedTemplate}
            onStartDesign={() => setActiveView("editor")}
          />
        )}

        {activeView === "editor" && (
          <EditorView
            surveyTitle={surveyTitle}
            selectedQuestion={selectedQuestion}
            onSelectQuestion={setSelectedQuestion}
            questionTypes={p0QuestionTypes}
            addedQuestions={addedQuestions}
            onAddQuestion={() => {
              setAddedQuestions((items) => [...items, selectedQuestion]);
            }}
            onPreview={() => setActiveView("preview")}
            onPublish={() => setActiveView("launch")}
          />
        )}

        {activeView === "preview" && <PreviewView template={selectedTemplate} surveyTitle={surveyTitle} onBackToDesign={() => setActiveView("editor")} onPublish={() => setActiveView("launch")} />}

        {activeView === "launch" && (
          <LaunchView
            shareLink={shareLink.url}
            qrCells={qrCells}
            publishState={publishState}
            onPublish={() => setPublishState("published")}
            onAnalyze={() => setActiveView("analytics")}
          />
        )}

        {activeView === "analytics" && <AnalyticsView />}
      </main>
    </div>
  );
}

function getTitle(view: ViewKey) {
  const titles: Record<ViewKey, string> = {
    workspace: "问卷管理工作台",
    create: "新建问卷",
    editor: "问卷设计",
    preview: "移动端答题预览",
    launch: "问卷发布与回收控制",
    analytics: "数据分析与 AI 解读",
  };
  return titles[view];
}

function WorkspaceView({
  selectedTemplate,
  onSelectTemplate,
  onNavigate,
}: {
  selectedTemplate: SurveyTemplate;
  onSelectTemplate: (template: SurveyTemplate) => void;
  onNavigate: (view: ViewKey) => void;
}) {
  const metrics = [
    ["回收总量", "12,486", "较上周 +18.6%"],
    ["进行中问卷", "18", "今日新增 3 个"],
    ["配额拦截", "326", "IP/交叉配额生效"],
    ["行业模板", "8 套", "小家电场景已发布"],
  ];

  return (
    <section className="workspace-grid">
      <section className="workflow-actions">
        <button onClick={() => onNavigate("create")}>
          <strong>新建问卷</strong>
          <span>选择空白、模板或高级模型开始</span>
        </button>
        <button onClick={() => onNavigate("editor")}>
          <strong>问卷设计</strong>
          <span>进入三栏编辑器和逻辑设计</span>
        </button>
        <button onClick={() => onNavigate("launch")}>
          <strong>问卷发布</strong>
          <span>配置二维码、短链、OpenID 防重</span>
        </button>
        <button onClick={() => onNavigate("analytics")}>
          <strong>数据分析</strong>
          <span>查看交叉表、高级题型与 AI 解读</span>
        </button>
      </section>

      <div className="metrics-row">
        {metrics.map(([label, value, meta]) => (
          <article className="metric-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{meta}</small>
          </article>
        ))}
      </div>

      <section className="panel project-panel">
        <div className="panel-heading">
          <h2>最近项目</h2>
          <button className="text-button">查看全部</button>
        </div>
        {["新品体验反馈问卷", "售后满意度 NPS 问卷", "功能需求 Kano 模型问卷", "品牌认知度问卷"].map((name, index) => (
          <button className="project-row" key={name} onClick={() => onNavigate(index === 0 ? "analytics" : "editor")}>
            <div>
              <strong>{name}</strong>
              <span>回收 {1486 - index * 214} 份 · 完成率 {76 + index * 3}%</span>
            </div>
            <em>{index === 0 ? "回收中" : "编辑中"}</em>
          </button>
        ))}
      </section>

      <section className="panel template-panel">
        <div className="panel-heading">
          <h2>模板库</h2>
          <button className="text-button">导入 SK</button>
        </div>
        <div className="template-list">
          {ALL_TEMPLATES.map((template) => (
            <button
              key={template.id}
              className={selectedTemplate.id === template.id ? "template-card selected" : "template-card"}
              onClick={() => onSelectTemplate(template)}
              onDoubleClick={() => onNavigate("create")}
            >
              <strong>{template.name}</strong>
              <span>{template.category} · {template.description}</span>
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}

function CreateSurveyView({
  selectedTemplate,
  surveyTitle,
  onTitleChange,
  onSelectTemplate,
  onStartDesign,
}: {
  selectedTemplate: SurveyTemplate;
  surveyTitle: string;
  onTitleChange: (value: string) => void;
  onSelectTemplate: (template: SurveyTemplate) => void;
  onStartDesign: () => void;
}) {
  return (
    <section className="create-layout">
      <section className="panel create-main">
        <div className="panel-heading">
          <h2>创建方式</h2>
          <button className="primary-button" onClick={onStartDesign}>进入问卷设计</button>
        </div>
        <div className="create-mode-grid">
          {["空白问卷", "行业模板", "高级研究模型"].map((mode, index) => (
            <button className={index === 1 ? "create-mode selected" : "create-mode"} key={mode}>
              <strong>{mode}</strong>
              <span>{index === 0 ? "从基础题型开始" : index === 1 ? "快速复用成熟问卷结构" : "KANO / SUS / PSM / MaxDiff"}</span>
            </button>
          ))}
        </div>

        <label className="survey-title-input">
          <span>问卷标题</span>
          <input value={surveyTitle} onChange={(event) => onTitleChange(event.target.value)} />
        </label>

        <div className="template-picker">
          <h3>选择模板</h3>
          <div className="template-list compact">
            {ALL_TEMPLATES.map((template) => (
              <button
                key={template.id}
                className={selectedTemplate.id === template.id ? "template-card selected" : "template-card"}
                onClick={() => onSelectTemplate(template)}
              >
                <strong>{template.name}</strong>
                <span>{template.category} · {getTemplatePageCount(template)} 页</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <aside className="panel create-summary">
        <h2>创建预览</h2>
        <div className="summary-block">
          <span>当前模板</span>
          <strong>{selectedTemplate.name}</strong>
        </div>
        <div className="summary-block">
          <span>推荐下一步</span>
          <strong>进入设计器补充题型和逻辑</strong>
        </div>
        <button className="primary-button wide" onClick={onStartDesign}>开始设计</button>
      </aside>
    </section>
  );
}

function EditorView({
  surveyTitle,
  selectedQuestion,
  onSelectQuestion,
  questionTypes,
  addedQuestions,
  onAddQuestion,
  onPreview,
  onPublish,
}: {
  surveyTitle: string;
  selectedQuestion: string;
  onSelectQuestion: (question: string) => void;
  questionTypes: ReturnType<typeof getP0QuestionTypes>;
  addedQuestions: string[];
  onAddQuestion: () => void;
  onPreview: () => void;
  onPublish: () => void;
}) {
  return (
    <section className="editor-shell">
      <aside className="question-palette">
        <div className="segmented">
          <button className="active">基础题</button>
          <button>高级题</button>
          <button>模型题</button>
        </div>
        <div className="question-grid">
          {questionTypes.map((question) => (
            <button
              key={question.label}
              className={selectedQuestion === question.label ? "question-chip active" : "question-chip"}
              onClick={() => onSelectQuestion(question.label)}
            >
              <strong>{question.label}</strong>
              <span>{question.note}</span>
            </button>
          ))}
        </div>
        <button className="primary-button wide" onClick={onAddQuestion}>添加当前题型</button>
      </aside>

      <section className="editor-canvas">
        <div className="survey-title-card">
          <span>{surveyTitle}</span>
          <strong>感谢您参与本次调研，预计耗时 3 分钟</strong>
        </div>
        {addedQuestions.map((question, index) => (
          <QuestionCard
            key={`${question}-${index}`}
            index={`Q${index + 1}`}
            title={index < 2 ? (index === 0 ? "您的年龄段" : "请对产品整体满意度评分") : `${question} 功能需求评估`}
            type={index < 2 ? (index === 0 ? "单选题" : "评分题") : "阶段二题型"}
            options={index === 0 ? ["18-24岁", "25-34岁", "35-44岁", "45岁以上"] : index === 1 ? ["1", "2", "3", "4", "5"] : ["有该功能时的感受", "没有该功能时的感受", "自动计算分类结果"]}
          />
        ))}
        <div className="editor-footer-actions">
          <button className="ghost-button" onClick={onPreview}>预览问卷</button>
          <button className="primary-button" onClick={onPublish}>去发布</button>
        </div>
      </section>

      <aside className="settings-panel">
        <h2>题目设置</h2>
        {["题目标题", "选项设置", "必填开关", "显示逻辑", "逻辑结束/跳转", "配额联动"].map((item) => (
          <label key={item}>
            <span>{item}</span>
            <input readOnly value={item === "逻辑结束/跳转" ? "通过逻辑设计配置" : "已配置"} />
          </label>
        ))}
      </aside>

      <section className="logic-panel">
        <div className="panel-heading">
          <h2>逻辑设计动作</h2>
          <button className="text-button">新增逻辑</button>
        </div>
        {DEFAULT_LOGIC_DESIGN_RULES.map((rule) => (
          <div className="logic-row" key={rule.id}>
            <strong>{rule.name}</strong>
            <span>当 {rule.when} 时，{rule.action === "end" ? "结束问卷" : `跳转到 ${rule.url}`}</span>
          </div>
        ))}
      </section>
    </section>
  );
}

function QuestionCard({
  index,
  title,
  type,
  options,
}: {
  index: string;
  title: string;
  type: string;
  options: string[];
}) {
  return (
    <article className="question-card">
      <div className="question-heading">
        <span>{index}</span>
        <strong>{title}</strong>
        <em>{type}</em>
      </div>
      <div className="option-row">
        {options.map((option) => (
          <span key={option}>{option}</span>
        ))}
      </div>
    </article>
  );
}

function PreviewView({
  template,
  surveyTitle,
  onBackToDesign,
  onPublish,
}: {
  template: SurveyTemplate;
  surveyTitle: string;
  onBackToDesign: () => void;
  onPublish: () => void;
}) {
  return (
    <section className="preview-layout">
      <div className="phone-frame">
        <div className="phone-screen">
          <div className="phone-hero">
            <strong>{surveyTitle || template.name}</strong>
          <span>预计 3 分钟 · {getTemplatePageCount(template)} 页</span>
          </div>
          <div className="mobile-question">
            <span>Q1</span>
            <strong>您的年龄段</strong>
            {["18-24岁", "25-34岁", "35-44岁"].map((option, index) => (
              <button className={index === 1 ? "selected" : ""} key={option}>{option}</button>
            ))}
          </div>
          <button className="mobile-next">下一页</button>
        </div>
      </div>

      <div className="preview-notes">
        <h2>腾讯问卷式移动体验</h2>
        <p>保留轻量答题路径，减少装饰信息，强化题目卡片、进度与主按钮。提交前可接入 OpenID 防重填、验证码、IP 限制和提交确认。</p>
        <div className="status-list">
          {["微信 OpenID 防重填", "防误点提交确认", "品牌白标主题", "提交后跳转链接"].map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <div className="preview-actions">
          <button className="ghost-button" onClick={onBackToDesign}>返回设计</button>
          <button className="primary-button" onClick={onPublish}>确认发布</button>
        </div>
      </div>
    </section>
  );
}

function getTemplatePageCount(template: SurveyTemplate) {
  const pages = template.schema.pages;
  return Array.isArray(pages) ? pages.length : 0;
}

function LaunchView({
  shareLink,
  qrCells,
  publishState,
  onPublish,
  onAnalyze,
}: {
  shareLink: string;
  qrCells: boolean[][];
  publishState: "draft" | "published";
  onPublish: () => void;
  onAnalyze: () => void;
}) {
  return (
    <section className="launch-grid">
      <article className="panel">
        <div className="panel-heading">
          <h2>投放链路</h2>
          <span className={publishState === "published" ? "publish-badge live" : "publish-badge"}>
            {publishState === "published" ? "已发布" : "草稿"}
          </span>
        </div>
        <div className="share-link">{shareLink}</div>
        <div className="launch-checks">
          {["二维码生成", "加密短链", "过期时间 72 小时", "最多 500 次访问", "微信 OpenID 防重填", "提交后跳转"].map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <div className="publish-actions">
          <button className="primary-button" onClick={onPublish}>发布问卷</button>
          <button className="ghost-button" onClick={onAnalyze}>查看数据分析</button>
        </div>
      </article>

      <article className="panel qr-panel">
        <h2>二维码预览</h2>
        <div className="qr-code" style={{ gridTemplateColumns: `repeat(${qrCells.length}, 1fr)` }}>
          {qrCells.flatMap((row, rowIndex) =>
            row.map((active, cellIndex) => (
              <i className={active ? "active" : ""} key={`${rowIndex}-${cellIndex}`} />
            ))
          )}
        </div>
      </article>
    </section>
  );
}

function AnalyticsView() {
  const crossTable = buildFullSurveyCrossTable(answerRows, {
    headerQuestionIds: ["age", "gender"],
    analysisQuestionIds: [],
  });

  return (
    <section className="analytics-layout">
      <div className="metrics-row">
        <article className="metric-card"><span>完成率</span><strong>82.4%</strong><small>样本质量良好</small></article>
        <article className="metric-card"><span>NPS</span><strong>+36</strong><small>推荐意愿偏正向</small></article>
        <article className="metric-card"><span>配额进度</span><strong>64%</strong><small>青年女性需补量</small></article>
      </div>

      <section className="panel chart-panel">
        <div className="panel-heading">
          <h2>回收趋势</h2>
          <div className="export-actions">
            <button className="ghost-button" onClick={() => exportRowsAsCsv(answerRows, "shield-survey-answers.csv")}>CSV 导出</button>
            <button className="primary-button" onClick={() => exportRowsAsExcel(answerRows, "shield-survey-answers.xls")}>Excel 导出</button>
          </div>
        </div>
        <div className="bar-chart">
          {[42, 68, 54, 86, 72, 96, 78].map((height, index) => (
            <span style={{ height: `${height}%` }} key={index} />
          ))}
        </div>
      </section>

      <section className="panel ai-panel">
        <h2>AI 解读草稿</h2>
        <p>用户对外观设计和操作便捷性评价较高，清洁难度与噪音控制是主要痛点。建议下一轮调研加入滑块题衡量价格接受区间，并用 KANO 模型验证智能预约、远程控制和自动清洁的优先级。</p>
      </section>

      <section className="panel advanced-analysis-panel">
        <div className="panel-heading">
          <h2>高级题型一键分析</h2>
          <button className="primary-button">生成 AI 解读</button>
        </div>
        <div className="advanced-grid">
          {ADVANCED_QUESTION_DEFINITIONS.map((item) => (
            <article key={item.type}>
              <strong>{item.label}</strong>
              <span>{item.output}</span>
              <p>{analyzeAdvancedQuestion(item.type)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="panel cross-table-panel">
        <div className="panel-heading">
          <h2>全问卷交叉表</h2>
          <span>表头：年龄 × 性别</span>
        </div>
        <p>{summarizeCrossTable(crossTable)}</p>
        <div className="cross-table-list">
          {crossTable.cells.slice(0, 6).map((cell) => (
            <div key={`${cell.header}-${cell.questionId}`}>
              <strong>{cell.header}</strong>
              <span>{cell.questionId} · {cell.count} 条 · {Math.round(cell.percent * 100)}%</span>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}

export default App;
