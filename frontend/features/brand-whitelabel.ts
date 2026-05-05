/**
 * Phase 5: 品牌白标配置
 * 
 * 功能：
 * 1. 自定义 Logo / 站名 / 配色
 * 2. 去除第三方元素（广告、外链、SurveyKing 水印）
 * 3. 自定义 favicon / 页面标题
 */

export interface BrandConfig {
  /** 站点名称 */
  siteName: string;
  /** Logo 图片 URL */
  logoUrl?: string;
  /** 主题色 */
  primaryColor?: string;
  /** 次要色 */
  secondaryColor?: string;
  /** 背景色 */
  backgroundColor?: string;
  /** 页脚文字 */
  footerText?: string;
  /** Favicon URL */
  faviconUrl?: string;
  /** 是否显示 SurveyKing 品牌信息 */
  showBranding?: boolean;
  /** 自定义 CSS */
  customCSS?: string;
}

/** 默认品牌配置（小家电行业模板） */
export const DEFAULT_BRAND: BrandConfig = {
  siteName: "神盾问卷",
  primaryColor: "#4f46e5",
  secondaryColor: "#6366f1",
  backgroundColor: "#f9fafb",
  footerText: "© 2026 神盾问卷 · 用户研究中台",
  showBranding: false,
};

/**
 * 应用品牌配置到 DOM
 */
export function applyBrandConfig(config: BrandConfig): void {
  // 1. 页面标题
  if (config.siteName) {
    document.title = config.siteName;
  }

  // 2. Favicon
  if (config.faviconUrl) {
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = config.faviconUrl;
  }

  // 3. CSS 变量
  const root = document.documentElement;
  if (config.primaryColor) {
    root.style.setProperty("--sjs-primary-backcolor", config.primaryColor);
    root.style.setProperty("--brand-primary", config.primaryColor);
  }
  if (config.secondaryColor) {
    root.style.setProperty("--brand-secondary", config.secondaryColor);
  }
  if (config.backgroundColor) {
    root.style.setProperty("--sjs-general-backcolor-dim", config.backgroundColor);
    root.style.setProperty("--brand-background", config.backgroundColor);
  }

  // 4. 自定义 CSS
  if (config.customCSS) {
    let style = document.getElementById("brand-custom-css");
    if (!style) {
      style = document.createElement("style");
      style.id = "brand-custom-css";
      document.head.appendChild(style);
    }
    style.textContent = config.customCSS;
  }

  // 5. 去除第三方品牌元素
  if (!config.showBranding) {
    removeBrandingElements();
  }
}

/**
 * 去除第三方品牌元素
 * 包括：SurveyKing 水印、外链、广告等
 */
function removeBrandingElements(): void {
  // 注入 CSS 隐藏品牌元素
  const style = document.createElement("style");
  style.id = "shield-no-brand";
  style.textContent = `
    /* 隐藏 SurveyKing 水印 */
    [class*="powered-by"],
    [class*="copyright"],
    [class*="watermark"],
    a[href*="surveyking"],
    a[href*="surveyking.com"] {
      display: none !important;
    }
    
    /* 去除外链按钮 */
    .survey-end a[target="_blank"]:not([href*="/s/"]),
    .survey-end a[href*="http"]:not([href*="localhost"]):not([href*="survey.yourbrand.com"]) {
      display: none !important;
    }
  `;
  document.head.appendChild(style);
}

/**
 * 从 SK 项目 setting 中解析品牌配置
 */
export function parseBrandFromSKSetting(
  setting: Record<string, unknown>
): BrandConfig {
  const brand: BrandConfig = { ...DEFAULT_BRAND };

  if (setting.siteName) brand.siteName = setting.siteName as string;
  if (setting.logoUrl) brand.logoUrl = setting.logoUrl as string;
  if (setting.primaryColor) brand.primaryColor = setting.primaryColor as string;
  if (setting.footerText) brand.footerText = setting.footerText as string;

  return brand;
}

/**
 * 品牌配置预设模板
 */
export const BRAND_TEMPLATES: Record<string, BrandConfig> = {
  // 极简白（默认）
  minimal: {
    siteName: "用户调研",
    primaryColor: "#4f46e5",
    backgroundColor: "#ffffff",
    footerText: "",
    showBranding: false,
  },
  // 小家电行业
  appliance: {
    siteName: "产品体验反馈",
    primaryColor: "#0d9488",
    secondaryColor: "#14b8a6",
    backgroundColor: "#f0fdfa",
    footerText: "© 2026 产品体验中心",
    showBranding: false,
  },
  // 企业蓝
  corporate: {
    siteName: "企业调查",
    primaryColor: "#1e40af",
    secondaryColor: "#3b82f6",
    backgroundColor: "#eff6ff",
    footerText: "© 2026 企业研究部",
    showBranding: false,
  },
};
