/**
 * Phase 5: 微信 OpenID 防重填 — 与 Agent2 中间件对接版
 *
 * 中间件 API（端口1992）：
 * - GET  /api/middleware/wechat/oauth?pid=xxx          — 发起微信 OAuth
 * - GET  /api/middleware/wechat/callback                — OAuth 回调
 * - GET  /api/middleware/wechat/verify-openid/:pid?openid=xxx — 预检查 OpenID
 * - POST /api/middleware/wechat/bind                    — 手动绑定
 * - POST /api/middleware/wechat/config                  — 配置防重填开关
 *
 * 对接流程：
 * 1. 发起授权 → 跳转 /api/middleware/wechat/oauth?pid=xxx
 * 2. 回调落地 → URL 带 openid → 存 localStorage
 * 3. 提交问卷 → header 加 X-WeChat-OpenId
 * 4. 或预检查 → /api/middleware/wechat/verify-openid/:pid?openid=xxx
 */

const MIDDLEWARE_API_BASE = "http://localhost:1992";

// ==================== 类型定义 ====================

export interface OpenIDCheckResult {
  hasSubmitted: boolean;
  answerId?: string;
  submitTime?: string;
}

export interface WeChatOAuthConfig {
  wechatAppId?: string;
  redirectUri?: string;
}

export interface WeChatAntiDupConfig {
  projectId: string;
  enabled: boolean;
  message?: string;  // 自定义提示语
}

// ==================== 核心功能 ====================

/**
 * 从当前 URL 获取 openid 参数
 * 优先级：URL query > localStorage 缓存
 */
export function getOpenIdFromURL(): string | null {
  const params = new URLSearchParams(window.location.search);
  const urlOpenId = params.get("openid");
  if (urlOpenId) {
    // 缓存到 localStorage
    localStorage.setItem("shield_wechat_openid", urlOpenId);
    return urlOpenId;
  }
  // 从缓存读取
  return localStorage.getItem("shield_wechat_openid");
}

/**
 * 清除缓存的 OpenID
 */
export function clearOpenIdCache(): void {
  localStorage.removeItem("shield_wechat_openid");
}

/**
 * 检测当前是否在微信浏览器中
 */
export function isWeChatBrowser(): boolean {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes("micromessenger");
}

/**
 * 发起微信 OAuth 授权跳转（通过中间件代理）
 * @param projectId 问卷项目 ID
 */
export function startWeChatOAuth(projectId: string): void {
  const url = `${MIDDLEWARE_API_BASE}/api/middleware/wechat/oauth?pid=${projectId}`;
  window.location.href = url;
}

/**
 * 通过微信 OAuth code 换取 openid（中间件回调处理）
 * 实际由中间件 /callback 端点处理，前端只需从 URL 读取 openid
 */
export async function getOpenIdByCode(_code: string): Promise<string> {
  // 中间件模式下，openid 直接在回调 URL 参数中返回
  // 不需要前端主动换取，但保留接口兼容性
  const openid = getOpenIdFromURL();
  if (openid) return openid;
  throw new Error("未找到 OpenID，请重新授权");
}

/**
 * 检查 OpenID 是否已提交过该问卷（中间件 API）
 */
export async function checkOpenIdSubmitted(
  projectId: string,
  openid: string
): Promise<OpenIDCheckResult> {
  try {
    const res = await fetch(
      `${MIDDLEWARE_API_BASE}/api/middleware/wechat/verify-openid/${projectId}?openid=${openid}`
    );
    const data = await res.json();
    if (data.success || data.code === 200) {
      const result = data.data || data;
      return {
        hasSubmitted: result.hasSubmitted ?? result.submitted ?? false,
        answerId: result.answerId,
        submitTime: result.submitTime || result.submit_time,
      };
    }
    return { hasSubmitted: false };
  } catch {
    // 中间件不可用，降级：不拦截
    console.warn("[Shield] 中间件不可用，跳过 OpenID 防重检查");
    return { hasSubmitted: false };
  }
}

/**
 * 增强的提交函数：OpenID 防重填 + Header 注入
 */
export async function submitWithOpenIdGuard(
  projectId: string,
  answer: Record<string, unknown>,
  openid: string | null,
  options?: { tempSave?: boolean }
): Promise<{ success: boolean; message?: string; data?: unknown }> {
  // 1. 如果有 openid，先检查是否已提交
  if (openid) {
    const check = await checkOpenIdSubmitted(projectId, openid);
    if (check.hasSubmitted) {
      return {
        success: false,
        message: "您已填写过此问卷，感谢参与！",
        data: check,
      };
    }
  }

  // 2. 提交答案，header 注入 OpenID
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (openid) {
    headers["X-WeChat-OpenId"] = openid;
  }

  try {
    const res = await fetch("http://localhost:1991/api/public/saveAnswer", {
      method: "POST",
      headers,
      body: JSON.stringify({
        projectId,
        answer: openid ? { ...answer, openid } : answer,
        tempSave: options?.tempSave ? 1 : 0,
      }),
    });
    const data = await res.json();
    return {
      success: data.code === 200,
      message: data.message,
      data: data.data,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "提交失败",
    };
  }
}

/**
 * 获取 OpenID 的统一入口
 * 优先级：URL 参数 / localStorage > 微信 OAuth 跳转 > null
 */
export async function resolveOpenId(
  projectId?: string,
  _config?: WeChatOAuthConfig
): Promise<string | null> {
  // 1. URL 参数 或 localStorage 缓存
  const cachedOpenId = getOpenIdFromURL();
  if (cachedOpenId) return cachedOpenId;

  // 2. 如果在微信中且有 projectId，发起 OAuth
  if (isWeChatBrowser() && projectId) {
    startWeChatOAuth(projectId);
    return null; // 会跳转，不会执行到这里
  }

  return null;
}

// ==================== 管理端 API ====================

/**
 * 配置项目的 OpenID 防重填开关
 */
export async function configAntiDuplication(
  config: WeChatAntiDupConfig
): Promise<{ success: boolean }> {
  try {
    const res = await fetch(
      `${MIDDLEWARE_API_BASE}/api/middleware/wechat/config`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      }
    );
    const data = await res.json();
    return { success: data.success || data.code === 200 };
  } catch {
    return { success: false };
  }
}

/**
 * 手动绑定 OpenID 到用户
 */
export async function bindOpenId(
  openid: string,
  userId?: string
): Promise<{ success: boolean }> {
  try {
    const res = await fetch(
      `${MIDDLEWARE_API_BASE}/api/middleware/wechat/bind`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openid, userId }),
      }
    );
    const data = await res.json();
    return { success: data.success || data.code === 200 };
  } catch {
    return { success: false };
  }
}
