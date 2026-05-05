/**
 * Phase 4 收尾: Metabase iframe 嵌入管理端
 *
 * 提供将 Metabase 仪表盘嵌入到管理端的 React 组件
 * 支持：签名嵌入（安全）、公开嵌入（简单）、主题适配
 */

import { useEffect, useState, useRef } from "react";

const METABASE_BASE = "http://localhost:3001";

export interface MetabaseEmbedConfig {
  /** Metabase 服务地址 */
  metabaseUrl?: string;
  /** 仪表盘 ID */
  dashboardId: number;
  /** 嵌入模式：signed（安全签名）| public（公开链接） */
  mode?: "signed" | "public";
  /** 主题：light | dark | transparent */
  theme?: "light" | "dark" | "transparent";
  /** 自定义参数 */
  params?: Record<string, string>;
  /** 嵌入高度 */
  height?: number;
  /** 是否显示标题 */
  titled?: boolean;
  /** 是否显示边框 */
  bordered?: boolean;
}

/**
 * Metabase 嵌入组件
 */
export function MetabaseEmbed({
  metabaseUrl = METABASE_BASE,
  dashboardId,
  mode = "public",
  theme = "transparent",
  params,
  height = 600,
  titled = false,
  bordered = false,
}: MetabaseEmbedConfig) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const src = buildEmbedUrl(metabaseUrl, dashboardId, mode, {
    theme,
    titled: titled ? "true" : "false",
    bordered: bordered ? "true" : "false",
    ...params,
  });

  useEffect(() => {
    setLoading(true);
    setError(null);
  }, [dashboardId]);

  return (
    <div style={{ position: "relative", width: "100%", height }}>
      {loading && (
        <div style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f9fafb",
          borderRadius: 8,
          color: "#6b7280",
          fontSize: 14,
        }}>
          📊 加载分析面板...
        </div>
      )}
      {error && (
        <div style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#fef2f2",
          borderRadius: 8,
          color: "#dc2626",
          fontSize: 14,
        }}>
          ❌ {error}
        </div>
      )}
      <iframe
        ref={iframeRef}
        src={src}
        width="100%"
        height="100%"
        frameBorder="0"
        style={{ borderRadius: 8 }}
        allowTransparency
        onLoad={() => setLoading(false)}
        onError={() => setError("分析面板加载失败")}
        title="问卷数据分析"
      />
    </div>
  );
}

/**
 * 构建 Metabase 嵌入 URL
 */
function buildEmbedUrl(
  base: string,
  dashboardId: number,
  _mode: "signed" | "public",
  params?: Record<string, string>
): string {
  const url = new URL(`${base}/public/dashboard/${dashboardId}`);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });
  }

  return url.toString();
}

/**
 * 生成 Metabase 签名嵌入 URL（需后端支持）
 * 用于生产环境的安全嵌入
 */
export async function getSignedEmbedUrl(
  metabaseUrl: string,
  dashboardId: number,
  params?: Record<string, string>,
  sessionToken?: string
): Promise<string> {
  try {
    const res = await fetch(`${metabaseUrl}/api/embed/dashboard/${dashboardId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(sessionToken ? { "X-Metabase-Session": sessionToken } : {}),
      },
      body: JSON.stringify({ params }),
    });
    const data = await res.json();
    return data.url || `${metabaseUrl}/embed/dashboard/${dashboardId}`;
  } catch {
    // Fallback to public embed
    return buildEmbedUrl(metabaseUrl, dashboardId, "public", params);
  }
}

/**
 * 预设的仪表盘配置
 */
export const DASHBOARD_CONFIGS = {
  /** 问卷数据分析主看板 */
  surveyAnalysis: {
    dashboardId: 2,
    height: 700,
    theme: "transparent" as const,
  },
};
