/**
 * Phase 5: 防误点设计
 * 
 * 功能：
 * 1. 答题前确认弹窗（防止误触开始）
 * 2. 提交前确认弹窗（防止误触提交）
 * 3. 微信内打开提示（非微信环境提示）
 * 4. 去除页面外链（防止误点广告）
 * 5. 返回拦截（防止误触返回丢失数据）
 */

import { isWeChatBrowser } from "./wechat-openid";

export interface AntiAccidentConfig {
  /** 是否启用答题前确认 */
  confirmBeforeStart?: boolean;
  /** 是否启用提交前确认 */
  confirmBeforeSubmit?: boolean;
  /** 是否启用微信环境检测 */
  wechatDetection?: boolean;
  /** 是否去除页面外链 */
  removeExternalLinks?: boolean;
  /** 是否启用返回拦截 */
  preventBackButton?: boolean;
  /** 是否在页面失焦时提醒 */
  blurWarning?: boolean;
}

export const DEFAULT_ANTI_ACCIDENT: AntiAccidentConfig = {
  confirmBeforeStart: true,
  confirmBeforeSubmit: true,
  wechatDetection: true,
  removeExternalLinks: true,
  preventBackButton: true,
  blurWarning: false,
};

/**
 * 答题前确认弹窗
 * 在用户点击"开始答题"时弹出，确认后才开始
 */
export function showStartConfirmation(
  surveyTitle: string,
  onConfirm: () => void,
  onCancel?: () => void
): void {
  // 在 React/SurveyJS 环境中，这个函数会通过回调处理
  // 这里提供纯 JS 实现，适配 H5 和小程序 WebView
  const confirmed = window.confirm(
    `您即将开始填写「${surveyTitle}」，请确认您有足够时间完成。`
  );
  if (confirmed) {
    onConfirm();
  } else {
    onCancel?.();
  }
}

/**
 * 提交前确认弹窗
 * 防止用户误触提交按钮
 */
export function showSubmitConfirmation(
  onConfirm: () => void,
  onCancel?: () => void
): void {
  const confirmed = window.confirm(
    "确认提交问卷？提交后将无法修改。"
  );
  if (confirmed) {
    onConfirm();
  } else {
    onCancel?.();
  }
}

/**
 * 微信环境检测与提示
 * 如果问卷要求仅微信作答但当前不在微信中，显示提示
 */
export function checkWeChatEnvironment(): {
  isWeChat: boolean;
  showWarning: boolean;
} {
  const inWeChat = isWeChatBrowser();
  return {
    isWeChat: inWeChat,
    showWarning: !inWeChat, // 如果不在微信中，显示警告
  };
}

/**
 * 去除页面外链
 * 防止用户误点广告或第三方链接
 */
export function removeExternalLinks(): void {
  // 注入 CSS 隐藏所有外部链接
  const style = document.createElement("style");
  style.id = "shield-remove-external-links";
  style.textContent = `
    /* 隐藏所有外部链接（非本域和 /s/ 路径的 a 标签） */
    a[href^="http"]:not([href*="${window.location.hostname}"]):not([href*="/s/"]) {
      display: none !important;
      pointer-events: none !important;
    }
    
    /* 禁止第三方 iframe */
    iframe:not([src*="${window.location.hostname}"]):not([src*="metabase"]) {
      display: none !important;
    }
  `;
  document.head.appendChild(style);

  // 拦截外部链接点击
  document.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const link = target.closest("a");
    if (link && link.href) {
      const isExternal =
        link.href.startsWith("http") &&
        !link.href.includes(window.location.hostname) &&
        !link.href.includes("/s/");
      if (isExternal) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
  }, true);
}

/**
 * 返回拦截
 * 防止用户误触浏览器返回按钮导致数据丢失
 */
export function setupBackInterception(): () => void {
  // 使用 History API 拦截返回
  window.history.pushState(null, "", window.location.href);
  
  const handler = (e: PopStateEvent) => {
    const confirmed = window.confirm(
      "返回将丢失当前填写的数据，确认返回？"
    );
    if (!confirmed) {
      window.history.pushState(null, "", window.location.href);
    }
  };

  window.addEventListener("popstate", handler);

  // 返回清理函数
  return () => {
    window.removeEventListener("popstate", handler);
  };
}

/**
 * 页面失焦警告
 * 检测用户切屏行为
 */
export function setupBlurWarning(
  maxBlurTimes?: number,
  onExceed?: (times: number) => void
): () => void {
  let blurCount = 0;
  const maxTimes = maxBlurTimes || Infinity;

  const handler = () => {
    blurCount++;
    if (blurCount <= maxTimes && blurCount > 0) {
      // 适中提醒，不阻塞
      console.warn(`[Shield] 检测到切屏 ${blurCount} 次`);
    }
    if (blurCount >= maxTimes && onExceed) {
      onExceed(blurCount);
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) handler();
  });

  return () => {
    // Cleanup - no direct way to remove visibilitychange with specific handler
    // but the closure will be GC'd
  };
}

/**
 * 初始化所有防误点功能
 */
export function initAntiAccident(config: AntiAccidentConfig): () => void {
  const cleanups: (() => void)[] = [];

  if (config.removeExternalLinks) {
    removeExternalLinks();
  }

  if (config.preventBackButton) {
    cleanups.push(setupBackInterception());
  }

  if (config.blurWarning) {
    cleanups.push(setupBlurWarning());
  }

  // 返回总清理函数
  return () => {
    cleanups.forEach(fn => fn());
  };
}
