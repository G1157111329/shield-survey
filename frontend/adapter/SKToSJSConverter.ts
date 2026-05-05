/**
 * SurveyKing Schema → SurveyJS JSON Converter
 *
 * 神盾计划 Phase 2 核心适配层
 * 将 SurveyKing 的 Java DTO 结构转换为 SurveyJS Core 可渲染的 JSON Schema
 */

import { applySurveyLogicRules, applyLogicRules, type LogicDesignRule } from "./LogicRuleConverter";

// ==================== Type Definitions ====================

/** SK QuestionType enum values */
export type SKQuestionType =
  | "FillBlank" | "Textarea" | "MultipleBlank" | "Signature" | "Score"
  | "Radio" | "Checkbox" | "Select" | "Cascader" | "Upload"
  | "MatrixAuto" | "MatrixRadio" | "MatrixCheckbox" | "MatrixFillBlank"
  | "MatrixScore" | "MatrixNps" | "Survey" | "QuestionSet"
  | "RichText" | "Pagination" | "Remark" | "SplitLine" | "Option"
  | "User" | "Dept" | "Nps" | "HorzBlank" | "Address" | "Barcode"
  | "Judge" | "RandomSurvey" | "DateTime" | "Slider";

/** SurveyKing Schema node (mirrors Java DTO) */
export interface SKSchema {
  id: string;
  title?: string;
  description?: string;
  type: SKQuestionType;
  attribute?: SKAttribute;
  dataSource?: SKDataSource[];
  children?: SKSchema[];
  row?: SKRow[];
  tags?: string[];
  linkSurveys?: unknown[];
  logicDesignRules?: LogicDesignRule[];
}

export interface SKAttribute {
  display?: string;        // "none" | "visible" | "hidden"
  hidden?: boolean;
  width?: number;
  dataType?: string;       // "text" | "number" | "date" | etc.
  required?: boolean;
  defaultChecked?: boolean;
  rows?: number;
  scope?: string;
  scopeDesc?: string;
  readOnly?: boolean;
  suffix?: string;
  textLimit?: string;      // "[1,2]" | "[,5]"
  answerLimit?: string;    // "[1,2]"
  finish?: boolean;
  placeholder?: string;
  columns?: number;
  content?: string;
  scoreStyle?: string;
  npsStart?: string;
  npsEnd?: string;
  npsStartNum?: number;
  npsTotalNum?: number;
  cameraOnly?: boolean;
  fileAccept?: string;
  maxFileCount?: number;
  maxFileSize?: number;
  requiredRule?: string;
  visibleRule?: string;
  finishRule?: string;
  jumpRule?: string;
  validateRule?: string;
  regexp?: { expression: string; message: string }[];
  examScore?: number;
  examCorrectAnswer?: string;
  examAnalysis?: string;
  cornerText?: string;
  cascaderLevel?: number;
  dictCode?: string;
  unique?: boolean;
  uniqueText?: string;
  backgroundImage?: string;
  headerImage?: string;
  statEnabled?: boolean;
  fieldInTitle?: boolean;
  autoSize?: string;
}

export interface SKDataSource {
  label: string;
  value: string;
  children?: SKDataSource[];
}

export interface SKRow {
  id: string;
  title: string;
}

/** SurveyJS element (simplified) */
export interface SJSElement {
  type: string;
  name: string;
  title?: string;
  description?: string;
  isRequired?: boolean;
  visible?: boolean;
  readOnly?: boolean;
  choices?: string[] | { value: string; text: string }[];
  elements?: SJSElement[];
  validators?: Record<string, unknown>[];
  [key: string]: unknown;
}

export interface SJSPage {
  name: string;
  title?: string;
  description?: string;
  elements: SJSElement[];
}

export interface SJSSurvey {
  title?: string;
  description?: string;
  pages: SJSPage[];
  showProgressBar?: string;
  progressBarType?: string;
  completeText?: string;
  pagePrevText?: string;
  pageNextText?: string;
  [key: string]: unknown;
}

// ==================== Type Mapping ====================

const SK_TO_SJS_TYPE: Record<SKQuestionType, string> = {
  FillBlank: "text",
  Textarea: "comment",
  MultipleBlank: "multipletext",
  Signature: "signaturepad",
  Score: "rating",
  Radio: "radiogroup",
  Checkbox: "checkbox",
  Select: "dropdown",
  Cascader: "dropdown",
  Upload: "file",
  MatrixAuto: "matrixdropdown",
  MatrixRadio: "matrix",
  MatrixCheckbox: "matrixdropdown",
  MatrixFillBlank: "matrixdropdown",
  MatrixScore: "matrixdropdown",
  MatrixNps: "matrix",
  Survey: "__survey__",
  QuestionSet: "panel",
  RichText: "html",
  Pagination: "__pagination__",
  Remark: "html",
  SplitLine: "html",
  Option: "html",
  User: "text",
  Dept: "text",
  Nps: "rating",
  HorzBlank: "text",
  Address: "text",
  Barcode: "text",
  Judge: "boolean",
  RandomSurvey: "panel",
  DateTime: "text",
  Slider: "text",
};

// ==================== Converter ====================

export class SKToSJSConverter {
  private pageCounter = 0;
  private currentPage: SJSPage | null = null;
  private pages: SJSPage[] = [];

  /**
   * Convert a SurveyKing schema tree to SurveyJS JSON
   */
  convert(skSchema: SKSchema): SJSSurvey {
    this.pageCounter = 0;
    this.currentPage = null;
    this.pages = [];

    // Create first page
    this.ensurePage(skSchema.title || "第1页");

    // Process children recursively
    if (skSchema.children) {
      for (const child of skSchema.children) {
        this.processNode(child);
      }
    }

    // Flush last page
    const lastPage = this.currentPage as SJSPage | null;
    if (lastPage && lastPage.elements.length > 0) {
      this.pages.push(lastPage);
    }

    const logicSurvey = applySurveyLogicRules(
      { pages: this.pages },
      skSchema.logicDesignRules || []
    ) as { pages: SJSPage[] } & Record<string, unknown>;

    return {
      title: skSchema.title,
      description: skSchema.description,
      ...logicSurvey,
      pages: logicSurvey.pages,
      showProgressBar: "top",
      progressBarType: "pages",
      completeText: "提交问卷",
      pagePrevText: "上一页",
      pageNextText: "下一页",
    };
  }

  private ensurePage(title: string): SJSPage {
    if (!this.currentPage) {
      this.pageCounter++;
      this.currentPage = {
        name: `page${this.pageCounter}`,
        title,
        elements: [],
      };
    }
    return this.currentPage;
  }

  private flushPage() {
    if (this.currentPage && this.currentPage.elements.length > 0) {
      this.pages.push(this.currentPage);
      this.currentPage = null;
    }
  }

  private processNode(node: SKSchema) {
    const sjsType = SK_TO_SJS_TYPE[node.type];

    // Handle structural types
    if (sjsType === "__survey__") {
      // Top-level survey, recurse children
      if (node.children) {
        for (const child of node.children) {
          this.processNode(child);
        }
      }
      return;
    }

    if (sjsType === "__pagination__") {
      // Page break - flush current page, start new one
      this.flushPage();
      this.pageCounter++;
      this.currentPage = {
        name: `page${this.pageCounter}`,
        title: node.title || `第${this.pageCounter}页`,
        elements: [],
      };
      return;
    }

    if (sjsType === "panel") {
      // QuestionSet / RandomSurvey → panel
      const panel = this.convertPanel(node);
      if (this.currentPage) {
        this.currentPage.elements.push(panel);
      }
      return;
    }

    // Regular question
    const element = this.convertQuestion(node);
    if (element && this.currentPage) {
      this.currentPage.elements.push(element);
    }
  }

  private convertQuestion(node: SKSchema): SJSElement | null {
    const sjsType = SK_TO_SJS_TYPE[node.type];
    const attr = node.attribute || {};

    const base: SJSElement = {
      type: sjsType,
      name: node.id,
      title: node.title,
      description: node.description,
      isRequired: attr.required || false,
      visible: attr.hidden ? false : (attr.display === "hidden" ? false : undefined),
      readOnly: attr.readOnly || false,
    };

    // Apply logic rules (visibleRule, requiredRule, finishRule, jumpRule)
    applyLogicRules(attr, base);

    // Type-specific conversion
    switch (node.type) {
      case "FillBlank":
      case "HorzBlank":
      case "DateTime":
        return this.convertFillBlank(node, base);

      case "Slider":
        return this.convertSlider(node, base);

      case "Textarea":
        return this.convertTextarea(node, base);

      case "MultipleBlank":
        return this.convertMultipleBlank(node, base);

      case "Radio":
      case "Checkbox":
      case "Select":
      case "Judge":
        return this.convertChoiceQuestion(node, base);

      case "Score":
      case "Nps":
        return this.convertRating(node, base);

      case "Upload":
        return this.convertFile(node, base);

      case "MatrixRadio":
      case "MatrixCheckbox":
      case "MatrixFillBlank":
      case "MatrixScore":
      case "MatrixAuto":
        return this.convertMatrix(node, base);

      case "Cascader":
        return this.convertCascader(node, base);

      case "RichText":
      case "Remark":
        return { ...base, type: "html", html: node.title || "" };

      case "SplitLine":
        return {
          type: "html",
          name: node.id,
          html: '<hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0"/>',
        };

      case "Option":
        return { ...base, type: "html", html: `<p style="color:#6b7280;font-size:13px">${node.title || ""}</p>` };

      case "Signature":
        return base;

      case "User":
      case "Dept":
        // Placeholder - needs custom widget in production
        return { ...base, title: `[${node.type === "User" ? "人员" : "部门"}] ${node.title || ""}` };

      case "Address":
        return { ...base, title: `[地址] ${node.title || ""}` };

      case "Barcode":
        return { ...base, title: `[条码] ${node.title || ""}` };

      default:
        console.warn(`Unsupported SK type: ${node.type}`);
        return base;
    }
  }

  private convertFillBlank(node: SKSchema, base: SJSElement): SJSElement {
    const attr = node.attribute || {};
    const result: SJSElement = { ...base };

    // DataType mapping
    if (node.type === "DateTime") {
      result.inputType = "datetime-local";
    } else if (attr.dataType === "number") {
      result.inputType = "number";
    } else if (attr.dataType === "date") {
      result.inputType = "date";
    } else if (attr.dataType === "dateTime") {
      result.inputType = "datetime-local";
    } else if (attr.dataType === "time") {
      result.inputType = "time";
    } else if (attr.dataType === "email") {
      result.inputType = "email";
    } else if (attr.dataType === "mobile") {
      result.inputType = "tel";
    } else if (attr.dataType === "idCard") {
      result.inputType = "text";
      // Add ID card regex validation
      result.validators = [{
        type: "regex",
        regex: "^\\d{17}[\\dXx]$",
        text: "请输入有效的身份证号",
      }];
    } else if (attr.dataType === "password") {
      result.inputType = "password";
    }

    if (attr.placeholder) result.placeholder = attr.placeholder;
    if (attr.suffix) {
      result.title = `${result.title}（${attr.suffix}）`;
    }

    // Text length limit
    if (attr.textLimit) {
      const limits = this.parseRange(attr.textLimit);
      if (limits[0]) (result as any).minLength = limits[0];
      if (limits[1]) (result as any).maxLength = limits[1];
    }

    // Required rule as custom validation
    if (attr.regexp && attr.regexp.length > 0) {
      result.validators = (result.validators || []).concat(
        attr.regexp.map(r => ({
          type: "regex",
          regex: r.expression,
          text: r.message,
        }))
      );
    }

    return result;
  }

  private convertSlider(_node: SKSchema, base: SJSElement): SJSElement {
    return {
      ...base,
      type: "text",
      inputType: "range",
      min: 0,
      max: 100,
      step: 1,
      defaultValue: 50,
    };
  }

  private convertTextarea(node: SKSchema, base: SJSElement): SJSElement {
    const attr = node.attribute || {};
    const result: SJSElement = { ...base };
    if (attr.rows) result.rows = attr.rows;
    if (attr.placeholder) result.placeholder = attr.placeholder;

    // Auto size
    if (attr.autoSize) {
      const range = this.parseRange(attr.autoSize);
      // SurveyJS doesn't have native autoSize, map to rows
      result.rows = range[0] || 4;
    }

    if (attr.textLimit) {
      const limits = this.parseRange(attr.textLimit);
      if (limits[1]) (result as any).maxLength = limits[1];
    }

    return result;
  }

  private convertMultipleBlank(node: SKSchema, base: SJSElement): SJSElement {
    const result: SJSElement = { ...base, type: "multipletext" };

    // Each child becomes an item in multipletext
    if (node.children && node.children.length > 0) {
      result.items = node.children.map(child => ({
        name: child.id,
        title: child.title || child.id,
        isRequired: child.attribute?.required || false,
      }));
    }

    return result;
  }

  private convertChoiceQuestion(node: SKSchema, base: SJSElement): SJSElement {
    const attr = node.attribute || {};
    const result: SJSElement = { ...base };

    // Convert dataSource → choices
    if (node.dataSource && node.dataSource.length > 0) {
      result.choices = node.dataSource.map(ds => ({
        value: ds.value,
        text: ds.label,
      }));
    }

    // Option columns layout
    if (attr.columns && attr.columns > 1) {
      result.colCount = attr.columns;
    }

    // Answer limit for checkbox
    if (node.type === "Checkbox" && attr.answerLimit) {
      const limits = this.parseRange(attr.answerLimit);
      // SurveyJS uses hasOther for "other" option
      // answerLimit maps to selectAll and minSelectedChoices
      if (limits[0]) (result as any).minSelectedChoices = limits[0];
      if (limits[1]) (result as any).maxSelectedChoices = limits[1];
    }

    // Boolean specific
    if (node.type === "Judge") {
      result.labelTrue = "是";
      result.labelFalse = "否";
    }

    // Default checked
    if (attr.defaultChecked && node.dataSource && node.dataSource.length > 0) {
      result.defaultValue = node.dataSource[0].value;
    }

    return result;
  }

  private convertRating(node: SKSchema, base: SJSElement): SJSElement {
    const attr = node.attribute || {};
    const result: SJSElement = { ...base, type: "rating" };

    if (node.type === "Nps" || node.type === "MatrixNps") {
      result.rateMin = attr.npsStartNum ?? 0;
      result.rateMax = attr.npsTotalNum ?? 10;
      result.minRateDescription = attr.npsStart || "完全不可能";
      result.maxRateDescription = attr.npsEnd || "极力推荐";
    } else {
      result.rateMin = 1;
      result.rateMax = 5;
      result.minRateDescription = "非常不满意";
      result.maxRateDescription = "非常满意";
    }

    return result;
  }

  private convertFile(node: SKSchema, base: SJSElement): SJSElement {
    const attr = node.attribute || {};
    const result: SJSElement = { ...base, type: "file" };

    if (attr.maxFileCount) result.maxSize = attr.maxFileCount;
    if (attr.maxFileSize) {
      // SK uses MB, SurveyJS uses bytes
      result.maxSize = attr.maxFileSize * 1024 * 1024;
    }
    if (attr.fileAccept) result.acceptedTypes = attr.fileAccept;
    if (attr.cameraOnly) {
      // Restrict to camera capture on mobile
      result.acceptedTypes = "image/*";
      (result as any).capture = "environment";
    }

    return result;
  }

  private convertMatrix(node: SKSchema, base: SJSElement): SJSElement {
    const attr = node.attribute || {};
    const result: SJSElement = { ...base };

    // Rows
    if (node.row && node.row.length > 0) {
      result.rows = node.row.map(r => ({
        value: r.id,
        text: r.title,
      }));
    }

    // Columns from dataSource
    if (node.dataSource && node.dataSource.length > 0) {
      if (node.type === "MatrixRadio" || node.type === "MatrixNps") {
        // Simple matrix: columns are just choice labels
        result.columns = node.dataSource.map(ds => ds.label || ds.value);
      } else {
        // MatrixDropdown: each column is a question
        result.columns = node.dataSource.map(ds => ({
          name: ds.value,
          title: ds.label,
          cellType: this.getMatrixCellType(node.type),
        }));
      }
    }

    if (attr.cornerText) {
      (result as any).cornerText = attr.cornerText;
    }

    return result;
  }

  private getMatrixCellType(skType: SKQuestionType): string {
    switch (skType) {
      case "MatrixFillBlank": return "text";
      case "MatrixScore": return "rating";
      case "MatrixCheckbox": return "checkbox";
      default: return "dropdown";
    }
  }

  private convertCascader(node: SKSchema, base: SJSElement): SJSElement {
    const attr = node.attribute || {};
    // SurveyJS doesn't have native cascader, use dropdown with choices
    // For multi-level, we'd need a custom widget
    const result: SJSElement = { ...base, type: "dropdown" };

    // Flatten first level of cascader data
    if (node.dataSource && node.dataSource.length > 0) {
      if (attr.cascaderLevel && attr.cascaderLevel > 1) {
        // TODO: Multi-level cascader needs custom widget
        // For now, flatten to first level
        result.choices = node.dataSource.map(ds => ({
          value: ds.value,
          text: ds.label,
        }));
        (result as any)._cascaderLevel = attr.cascaderLevel;
        (result as any)._needsCustomWidget = true;
      } else {
        result.choices = node.dataSource.map(ds => ({
          value: ds.value,
          text: ds.label,
        }));
      }
    }

    return result;
  }

  private convertPanel(node: SKSchema): SJSElement {
    const panel: SJSElement = {
      type: "panel",
      name: node.id,
      title: node.title,
      description: node.description,
      elements: [],
    };

    if (node.children) {
      for (const child of node.children) {
        const sjsType = SK_TO_SJS_TYPE[child.type];
        if (sjsType === "__pagination__") {
          // Ignore page breaks inside panels
          continue;
        }
        if (sjsType === "panel") {
          panel.elements!.push(this.convertPanel(child));
        } else {
          const element = this.convertQuestion(child);
          if (element) panel.elements!.push(element);
        }
      }
    }

    return panel;
  }

  // ==================== Utility ====================

  /**
   * Parse SK range strings like "[1,5]" or "[,3]" or "[2,]"
   */
  private parseRange(range: string): [number | null, number | null] {
    if (!range) return [null, null];
    const cleaned = range.replace(/[\[\]()]/g, "");
    const parts = cleaned.split(",");
    return [
      parts[0] ? parseInt(parts[0], 10) || null : null,
      parts[1] ? parseInt(parts[1], 10) || null : null,
    ];
  }
}

// ==================== Reverse Converter (SurveyJS data → SK Answer) ====================

/**
 * Convert SurveyJS answer data back to SurveyKing answer format
 */
export function convertAnswerToSK(
  surveyData: Record<string, unknown>,
  openid?: string
): Record<string, unknown> {
  const answer: Record<string, unknown> = { ...surveyData };

  if (openid) {
    answer.openid = openid;
  }

  return answer;
}

// ==================== Export mapping table for UI ====================

export const TYPE_MAP = SK_TO_SJS_TYPE;

export const COMPATIBILITY: Record<string, "direct" | "adapt" | "custom"> = {
  FillBlank: "direct",
  Textarea: "direct",
  MultipleBlank: "direct",
  Signature: "direct",
  Score: "direct",
  Radio: "direct",
  Checkbox: "direct",
  Select: "direct",
  Upload: "direct",
  Nps: "direct",
  Judge: "direct",
  RichText: "direct",
  MatrixRadio: "direct",
  MatrixCheckbox: "direct",
  MatrixFillBlank: "direct",
  MatrixScore: "direct",
  HorzBlank: "direct",
  Remark: "direct",
  SplitLine: "direct",
  Option: "direct",
  Pagination: "direct",
  Survey: "direct",
  QuestionSet: "direct",
  RandomSurvey: "direct",
  Cascader: "adapt",
  MatrixAuto: "adapt",
  MatrixNps: "adapt",
  User: "custom",
  Dept: "custom",
  Address: "custom",
  Barcode: "custom",
  DateTime: "direct",
  Slider: "adapt",
};
