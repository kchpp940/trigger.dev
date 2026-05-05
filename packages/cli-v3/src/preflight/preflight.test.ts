import { describe, it, expect, beforeEach, afterEach } from "vitest";
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import {
  PreflightSummary,
  PreflightOptions,
  PreflightExitCode,
  CheckRegistry,
  getPreflightExitCode,
  shouldBlockExecution,
} from "../index.js";
import type { PreflightCheck, PreflightCheckContext, PreflightCheckResultItem } from "../types.js";

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "preflight-test-"));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

function createSummary(overrides: Partial<PreflightSummary>): PreflightSummary {
  return {
    total: overrides.results?.length ?? 0,
    passed: overrides.passed ?? 0,
    errors: overrides.errors ?? 0,
    warnings: overrides.warnings ?? 0,
    results: overrides.results ?? [],
    durationMs: 100,
  };
}

describe("getPreflightExitCode", () => {
  describe("default behavior (no options)", () => {
    it("returns SUCCESS when all checks passed", () => {
      const summary = createSummary({
        passed: 3,
        errors: 0,
        warnings: 0,
      });

      expect(getPreflightExitCode(summary)).toBe(PreflightExitCode.SUCCESS);
    });

    it("returns SUCCESS even when there are warnings", () => {
      const summary = createSummary({
        passed: 2,
        errors: 0,
        warnings: 1,
      });

      expect(getPreflightExitCode(summary)).toBe(PreflightExitCode.SUCCESS);
    });

    it("returns SUCCESS even when there are errors (advisory mode by default)", () => {
      const summary = createSummary({
        passed: 1,
        errors: 2,
        warnings: 1,
      });

      expect(getPreflightExitCode(summary)).toBe(PreflightExitCode.SUCCESS);
    });
  });

  describe("with checkOnly=true", () => {
    it("returns SUCCESS when no errors", () => {
      const summary = createSummary({
        passed: 3,
        errors: 0,
        warnings: 1,
      });

      expect(getPreflightExitCode(summary, { checkOnly: true })).toBe(PreflightExitCode.SUCCESS);
    });

    it("returns ERROR when there are errors", () => {
      const summary = createSummary({
        passed: 1,
        errors: 2,
        warnings: 0,
      });

      expect(getPreflightExitCode(summary, { checkOnly: true })).toBe(PreflightExitCode.ERROR);
    });
  });

  describe("with enforce=true", () => {
    it("returns SUCCESS when no errors", () => {
      const summary = createSummary({
        passed: 3,
        errors: 0,
        warnings: 1,
      });

      expect(getPreflightExitCode(summary, { enforce: true })).toBe(PreflightExitCode.SUCCESS);
    });

    it("returns ERROR when there are errors", () => {
      const summary = createSummary({
        passed: 1,
        errors: 2,
        warnings: 0,
      });

      expect(getPreflightExitCode(summary, { enforce: true })).toBe(PreflightExitCode.ERROR);
    });
  });
});

describe("shouldBlockExecution", () => {
  describe("default behavior (no options)", () => {
    it("returns false when all checks passed", () => {
      const summary = createSummary({
        passed: 3,
        errors: 0,
        warnings: 0,
      });

      expect(shouldBlockExecution(summary)).toBe(false);
    });

    it("returns false when there are warnings", () => {
      const summary = createSummary({
        passed: 2,
        errors: 0,
        warnings: 2,
      });

      expect(shouldBlockExecution(summary)).toBe(false);
    });

    it("returns false even when there are errors (advisory mode by default)", () => {
      const summary = createSummary({
        passed: 0,
        errors: 3,
        warnings: 1,
      });

      expect(shouldBlockExecution(summary)).toBe(false);
    });
  });

  describe("with checkOnly=true", () => {
    it("returns false when no errors", () => {
      const summary = createSummary({
        passed: 3,
        errors: 0,
        warnings: 1,
      });

      expect(shouldBlockExecution(summary, { checkOnly: true })).toBe(false);
    });

    it("returns true when there are errors", () => {
      const summary = createSummary({
        passed: 1,
        errors: 2,
        warnings: 0,
      });

      expect(shouldBlockExecution(summary, { checkOnly: true })).toBe(true);
    });
  });

  describe("with enforce=true", () => {
    it("returns false when no errors", () => {
      const summary = createSummary({
        passed: 3,
        errors: 0,
        warnings: 1,
      });

      expect(shouldBlockExecution(summary, { enforce: true })).toBe(false);
    });

    it("returns true when there are errors", () => {
      const summary = createSummary({
        passed: 1,
        errors: 2,
        warnings: 0,
      });

      expect(shouldBlockExecution(summary, { enforce: true })).toBe(true);
    });
  });
});

describe("CheckRegistry", () => {
  it("can register and retrieve checks", () => {
    const registry = new CheckRegistry();
    const check: PreflightCheck = {
      id: "test.check",
      category: "config",
      severity: "warning",
      title: "Test Check",
      description: "A test check",
      async run(): Promise<PreflightCheckResultItem> {
        return {
          ok: true,
          checkId: "test.check",
          category: "config",
          severity: "warning",
          title: "Test Check",
          message: "OK",
        };
      },
    };

    registry.register(check);
    expect(registry.get("test.check")).toBe(check);
  });

  it("returns undefined for unregistered checks", () => {
    const registry = new CheckRegistry();
    expect(registry.get("nonexistent")).toBeUndefined();
  });

  it("can run all registered checks", async () => {
    const registry = new CheckRegistry();

    const passingCheck: PreflightCheck = {
      id: "test.pass",
      category: "config",
      severity: "warning",
      title: "Passing Check",
      description: "Passes",
      async run(): Promise<PreflightCheckResultItem> {
        return {
          ok: true,
          checkId: "test.pass",
          category: "config",
          severity: "warning",
          title: "Passing Check",
          message: "OK",
        };
      },
    };

    const failingCheck: PreflightCheck = {
      id: "test.fail",
      category: "environment",
      severity: "warning",
      title: "Failing Check",
      description: "Fails",
      async run(): Promise<PreflightCheckResultItem> {
        return {
          ok: false,
          checkId: "test.fail",
          category: "environment",
          severity: "warning",
          title: "Failing Check",
          message: "Something is wrong",
        };
      },
    };

    registry.register(passingCheck);
    registry.register(failingCheck);

    const context: PreflightCheckContext = { cwd: tmpDir };
    const summary = await registry.runAll(context);

    expect(summary.total).toBe(2);
    expect(summary.passed).toBe(1);
    expect(summary.warnings).toBe(1);
    expect(summary.results).toHaveLength(2);
  });

  it("handles check exceptions gracefully", async () => {
    const registry = new CheckRegistry();

    const errorCheck: PreflightCheck = {
      id: "test.error",
      category: "runtime",
      severity: "warning",
      title: "Error Check",
      description: "Throws",
      async run(): Promise<PreflightCheckResultItem> {
        throw new Error("Unexpected failure");
      },
    };

    registry.register(errorCheck);

    const context: PreflightCheckContext = { cwd: tmpDir };
    const summary = await registry.runAll(context);

    expect(summary.total).toBe(1);
    expect(summary.errors).toBe(0);
    expect(summary.warnings).toBe(1);
    expect(summary.results[0].message).toContain("Unexpected failure");
  });
});

describe("result aggregation", () => {
  it("correctly counts passed, errors, warnings", async () => {
    const registry = new CheckRegistry();

    const checks: PreflightCheck[] = [
      {
        id: "a",
        category: "config",
        severity: "warning",
        title: "A",
        description: "Passes",
        async run() {
          return { ok: true, checkId: "a", category: "config", severity: "warning", title: "A", message: "OK" };
        },
      },
      {
        id: "b",
        category: "environment",
        severity: "warning",
        title: "B",
        description: "Warns",
        async run() {
          return { ok: false, checkId: "b", category: "environment", severity: "warning", title: "B", message: "Warning" };
        },
      },
      {
        id: "c",
        category: "runtime",
        severity: "warning",
        title: "C",
        description: "Passes",
        async run() {
          return { ok: true, checkId: "c", category: "runtime", severity: "warning", title: "C", message: "OK" };
        },
      },
    ];

    for (const check of checks) {
      registry.register(check);
    }

    const context: PreflightCheckContext = { cwd: tmpDir };
    const summary = await registry.runAll(context);

    expect(summary.total).toBe(3);
    expect(summary.passed).toBe(2);
    expect(summary.errors).toBe(0);
    expect(summary.warnings).toBe(1);
  });
});
