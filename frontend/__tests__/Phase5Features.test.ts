// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getOpenIdFromURL,
  isWeChatBrowser,
  checkOpenIdSubmitted,
  submitWithOpenIdGuard,
  resolveOpenId,
} from "../features/wechat-openid";
import {
  applyBrandConfig,
  parseBrandFromSKSetting,
  BRAND_TEMPLATES,
  DEFAULT_BRAND,
} from "../features/brand-whitelabel";
import type { BrandConfig } from "../features/brand-whitelabel";
import {
  showStartConfirmation,
  showSubmitConfirmation,
  checkWeChatEnvironment,
  initAntiAccident,
  DEFAULT_ANTI_ACCIDENT,
} from "../features/anti-accident";
import type { AntiAccidentConfig } from "../features/anti-accident";

describe("wechat-openid", () => {
  beforeEach(() => {
    // Reset URL and localStorage
    window.location.search = "";
    localStorage.removeItem("shield_wechat_openid");
  });

  it("extracts openid from URL", () => {
    window.history.pushState({}, "", "?openid=wx_test_123");
    expect(getOpenIdFromURL()).toBe("wx_test_123");
    window.history.pushState({}, "", "/");
  });

  it("returns null when no openid in URL", () => {
    // Clear localStorage first to avoid cached value from previous test
    localStorage.removeItem("shield_wechat_openid");
    window.history.pushState({}, "", "?other=param");
    expect(getOpenIdFromURL()).toBeNull();
    window.history.pushState({}, "", "/");
  });

  it("detects WeChat browser", () => {
    // Default (non-WeChat)
    expect(isWeChatBrowser()).toBe(false);
  });

  it("submitWithOpenIdGuard blocks duplicate submission", async () => {
    // Mock the check to return hasSubmitted: true
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      json: () => Promise.resolve({ success: true, data: { hasSubmitted: true } }),
    } as Response);

    const result = await submitWithOpenIdGuard(
      "test-project",
      { q1: "a1" },
      "wx_duplicate"
    );

    expect(result.success).toBe(false);
    expect(result.message).toContain("已填写");
    vi.restoreAllMocks();
  });
});

describe("brand-whitelabel", () => {
  it("has default brand config", () => {
    expect(DEFAULT_BRAND.siteName).toBe("神盾问卷");
    expect(DEFAULT_BRAND.showBranding).toBe(false);
  });

  it("has brand templates", () => {
    expect(Object.keys(BRAND_TEMPLATES).length).toBeGreaterThanOrEqual(3);
    expect(BRAND_TEMPLATES.appliance.primaryColor).toBe("#0d9488");
    expect(BRAND_TEMPLATES.corporate.primaryColor).toBe("#1e40af");
  });

  it("parses brand from SK setting", () => {
    const setting = {
      siteName: "测试问卷",
      primaryColor: "#ff0000",
    };
    const brand = parseBrandFromSKSetting(setting);
    expect(brand.siteName).toBe("测试问卷");
    expect(brand.primaryColor).toBe("#ff0000");
  });

  it("applyBrandConfig sets document title", () => {
    applyBrandConfig({ ...DEFAULT_BRAND, siteName: "品牌测试" });
    expect(document.title).toBe("品牌测试");
  });
});

describe("anti-accident", () => {
  it("has default config with all protections enabled", () => {
    expect(DEFAULT_ANTI_ACCIDENT.confirmBeforeStart).toBe(true);
    expect(DEFAULT_ANTI_ACCIDENT.confirmBeforeSubmit).toBe(true);
    expect(DEFAULT_ANTI_ACCIDENT.wechatDetection).toBe(true);
    expect(DEFAULT_ANTI_ACCIDENT.removeExternalLinks).toBe(true);
    expect(DEFAULT_ANTI_ACCIDENT.preventBackButton).toBe(true);
  });

  it("checkWeChatEnvironment returns correct state", () => {
    const result = checkWeChatEnvironment();
    expect(result.isWeChat).toBe(false);
    expect(result.showWarning).toBe(true);
  });

  it("initAntiAccident returns cleanup function", () => {
    const cleanup = initAntiAccident({
      removeExternalLinks: false,
      preventBackButton: false,
      blurWarning: false,
    });
    expect(typeof cleanup).toBe("function");
    cleanup();
  });

  it("showStartConfirmation calls onConfirm when confirmed", () => {
    const onConfirm = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    showStartConfirmation("测试问卷", onConfirm);
    expect(onConfirm).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("showSubmitConfirmation calls onCancel when cancelled", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    showSubmitConfirmation(onConfirm, onCancel);
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
