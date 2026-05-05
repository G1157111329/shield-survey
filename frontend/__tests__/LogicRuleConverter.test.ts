import { describe, it, expect } from "vitest";
import {
  convertRule,
  convertExpression,
  applyLogicRules,
  convertCalculateRule,
  convertCheckedRule,
} from "../adapter/LogicRuleConverter";

describe("LogicRuleConverter", () => {
  describe("convertExpression", () => {
    it("converts ${qId} to {qId}", () => {
      // Access internal function via convertRule
      const result = convertRule("visibleRule", "${q1} = 'yes'");
      expect(result?.visibleIf).toBe("{q1} = 'yes'");
    });

    it("converts multiple question references", () => {
      const result = convertRule("visibleRule", "${q1} = 'a' and ${q2} != 'b'");
      expect(result?.visibleIf).toBe("{q1} = 'a' and {q2} != 'b'");
    });

    it("converts 'unchecked' to 'not contains'", () => {
      const result = convertRule("visibleRule", "${q1} unchecked 'option1'");
      expect(result?.visibleIf).toBe("{q1} not contains 'option1'");
    });

    it("converts 'answered' to 'notempty'", () => {
      const result = convertRule("requiredRule", "${q1} answered");
      expect(result?.requiredIf).toBe("{q1} notempty");
    });

    it("converts 'unanswered' to 'empty'", () => {
      const result = convertRule("visibleRule", "${q1} unanswered");
      expect(result?.visibleIf).toBe("{q1} empty");
    });

    it("handles numeric comparisons", () => {
      const result = convertRule("visibleRule", "${score} > 5");
      expect(result?.visibleIf).toBe("{score} > 5");
    });

    it("handles contains operator", () => {
      const result = convertRule("visibleRule", "${q1} contains 'text'");
      expect(result?.visibleIf).toBe("{q1} contains 'text'");
    });

    it("handles notempty operator", () => {
      const result = convertRule("requiredRule", "${q1} notempty");
      expect(result?.requiredIf).toBe("{q1} notempty");
    });
  });

  describe("convertRule", () => {
    it("returns null for empty/undefined expressions", () => {
      expect(convertRule("visibleRule", undefined)).toBeNull();
      expect(convertRule("visibleRule", "")).toBeNull();
      expect(convertRule("visibleRule", "  ")).toBeNull();
    });

    it("maps visibleRule to visibleIf", () => {
      const result = convertRule("visibleRule", "${q1} = 'yes'");
      expect(result).toEqual({ visibleIf: "{q1} = 'yes'" });
    });

    it("maps requiredRule to requiredIf", () => {
      const result = convertRule("requiredRule", "${q1} = 'yes'");
      expect(result).toEqual({ requiredIf: "{q1} = 'yes'" });
    });

    it("maps finishRule to visibleIf", () => {
      const result = convertRule("finishRule", "${q1} = 'done'");
      expect(result).toEqual({ visibleIf: "{q1} = 'done'" });
    });

    it("returns null for validateRule (not expression-based)", () => {
      expect(convertRule("validateRule", "some rule")).toBeNull();
    });
  });

  describe("applyLogicRules", () => {
    it("applies multiple rules to element", () => {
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

    it("skips empty rules", () => {
      const element: Record<string, unknown> = { type: "text", name: "q1" };
      applyLogicRules({ visibleRule: undefined, requiredRule: "" }, element);
      expect(element.visibleIf).toBeUndefined();
      expect(element.requiredIf).toBeUndefined();
    });
  });

  describe("convertCalculateRule", () => {
    it("converts arithmetic expressions", () => {
      expect(convertCalculateRule("${q1} + ${q2}")).toBe("{q1} + {q2}");
    });

    it("converts complex formulas", () => {
      expect(convertCalculateRule("(${q1} * ${q2}) / 100")).toBe("({q1} * {q2}) / 100");
    });

    it("returns null for empty input", () => {
      expect(convertCalculateRule(undefined)).toBeNull();
    });
  });

  describe("convertCheckedRule", () => {
    it("parses checked rule pairs", () => {
      const result = convertCheckedRule("opt1: ${q1} = 'yes', opt2: ${q2} = 'no'");
      expect(result).not.toBeNull();
      expect(result!.get("opt1")).toBe("{q1} = 'yes'");
      expect(result!.get("opt2")).toBe("{q2} = 'no'");
    });

    it("returns null for empty input", () => {
      expect(convertCheckedRule(undefined)).toBeNull();
    });
  });
});
