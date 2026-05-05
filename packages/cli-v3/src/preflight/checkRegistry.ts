import type {
  PreflightCheck,
  PreflightCheckContext,
  PreflightCheckResultItem,
  PreflightOptions,
  PreflightSummary,
} from "./types.js";
import { logger } from "../utilities/logger.js";

export class CheckRegistry {
  private checks: Map<string, PreflightCheck> = new Map();

  register(check: PreflightCheck): void {
    if (this.checks.has(check.id)) {
      logger.warn(`Preflight check "${check.id}" is already registered, overwriting`);
    }
    this.checks.set(check.id, check);
  }

  get(id: string): PreflightCheck | undefined {
    return this.checks.get(id);
  }

  getAll(): PreflightCheck[] {
    return Array.from(this.checks.values());
  }

  async runAll(
    context: PreflightCheckContext,
    _options?: PreflightOptions
  ): Promise<PreflightSummary> {
    const checks = this.getAll();
    const results: PreflightCheckResultItem[] = [];
    let passed = 0;
    const startTime = performance.now();

    logger.debug(`Running ${checks.length} preflight checks...`);

    for (const check of checks) {
      logger.debug(`Running preflight check: ${check.id}`);
      try {
        const result = await check.run(context);
        results.push(result);
        if (result.ok) {
          passed++;
        }
      } catch (error) {
        logger.debug(`Preflight check "${check.id}" failed with error`, { error });
        results.push({
          ok: false,
          checkId: check.id,
          category: check.category,
          severity: "error",
          title: check.title,
          message: `Preflight check encountered an unexpected error: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    }

    const errors = results.filter((r) => !r.ok && r.severity === "error").length;
    const warnings = results.filter((r) => !r.ok && r.severity === "warning").length;
    const durationMs = Math.round(performance.now() - startTime);

    logger.debug(
      `Preflight checks complete: total=${checks.length}, passed=${passed}, errors=${errors}, warnings=${warnings} in ${durationMs}ms`
    );

    return {
      total: checks.length,
      passed,
      errors,
      warnings,
      results,
      durationMs,
    };
  }
}

export const checkRegistry = new CheckRegistry();
