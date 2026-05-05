import { log } from "@clack/prompts";
import chalk from "chalk";
import type {
  PreflightCheckResultItem,
  PreflightSummary,
  PreflightFix,
  PreflightCategory,
  PreflightSeverity,
  PreflightExitCode,
  PreflightOptions,
} from "./types.js";
import {
  chalkError,
  chalkWarning,
  chalkSuccess,
  chalkGrey,
  cliLink,
} from "../utilities/cliOutput.js";

const categoryEmoji: Record<PreflightCategory, string> = {
  config: "⚙️",
  environment: "🌍",
  runtime: "🏃",
};

const severityEmoji: Record<PreflightSeverity, string> = {
  error: "❌",
  warning: "⚠️",
};

function formatFix(fix: PreflightFix): string {
  const lines: string[] = [];

  if (fix.type === "command" && fix.command) {
    lines.push(`   💡 ${fix.description}`);
    lines.push(`      ${chalkGrey("Run:")} ${chalk.italic(fix.command)}`);
  } else if (fix.type === "manual" && fix.instruction) {
    lines.push(`   💡 ${fix.description}`);
    lines.push(`      ${chalkGrey("Manual:")} ${fix.instruction}`);
  } else if (fix.type === "link" && fix.url) {
    lines.push(`   💡 ${chalkGrey(`${fix.description}:`)} ${cliLink(fix.url, fix.url)}`);
  }

  return lines.join("\n");
}

function formatResult(result: PreflightCheckResultItem): string {
  const lines: string[] = [];
  const emoji = severityEmoji[result.severity];
  const categoryEm = categoryEmoji[result.category] || "📋";

  const prefix = result.severity === "error" 
    ? chalkError(`${emoji} Error`)
    : chalkWarning(`${emoji} Warning`);

  lines.push(`\n${prefix} ${categoryEm} ${result.title}`);
  lines.push(`   ${chalkGrey(result.message)}`);

  if (result.fixes && result.fixes.length > 0) {
    for (const fix of result.fixes) {
      lines.push(`\n${formatFix(fix)}`);
    }
  }

  return lines.join("\n");
}

export function printPreflightSummary(summary: PreflightSummary): void {
  const total = summary.total;
  const passed = summary.passed;
  const errors = summary.errors;
  const warnings = summary.warnings;

  log.message("\n" + chalk.bold("🔍 Preflight Check Results"));
  log.message(chalkGrey("━".repeat(50)));

  const statusParts: string[] = [];
  if (passed > 0) statusParts.push(chalkSuccess(`${passed} passed`));
  if (errors > 0) statusParts.push(chalkError(`${errors} error${errors !== 1 ? "s" : ""}`));
  if (warnings > 0) statusParts.push(chalkWarning(`${warnings} warning${warnings !== 1 ? "s" : ""}`));

  const statusLine = statusParts.length > 0 ? statusParts.join(" • ") : "All checks passed";
  log.message(`\n📊 ${statusLine}`);

  const errorResults = summary.results.filter((r) => !r.ok && r.severity === "error");
  const warningResults = summary.results.filter((r) => !r.ok && r.severity === "warning");

  if (errorResults.length > 0) {
    log.message(`\n${chalk.bold(chalkError("❌ Errors:"))}`);
    for (const result of errorResults) {
      log.message(formatResult(result));
    }
  }

  if (warningResults.length > 0) {
    log.message(`\n${chalk.bold(chalkWarning("⚠️ Warnings:"))}`);
    for (const result of warningResults) {
      log.message(formatResult(result));
    }
  }

  log.message(chalkGrey("\n" + "━".repeat(50)));
}

/**
 * Get exit code based on preflight results and options.
 * 
 * DEFAULT BEHAVIOR (no options): Always returns SUCCESS (0)
 * - Preflight runs in "read-only" mode, prints results but doesn't block.
 * 
 * WITH checkOnly=true: Returns ERROR if there are errors
 * - Used when user just wants to validate without executing.
 * 
 * WITH enforce=true: Returns ERROR if there are errors
 * - User explicitly wants preflight to block on errors.
 */
export function getPreflightExitCode(
  summary: PreflightSummary,
  options?: PreflightOptions
): PreflightExitCode {
  const { errors } = summary;
  const { checkOnly = false, enforce = false } = options || {};

  if (errors > 0 && (checkOnly || enforce)) {
    return PreflightExitCode.ERROR;
  }

  return PreflightExitCode.SUCCESS;
}

/**
 * Determine if execution should be blocked.
 * 
 * DEFAULT: Returns false - preflight never blocks by default.
 * ONLY blocks when:
 * - checkOnly=true (validation-only mode)
 * - enforce=true (explicit strict mode)
 */
export function shouldBlockExecution(
  summary: PreflightSummary,
  options?: PreflightOptions
): boolean {
  const { errors } = summary;
  const { checkOnly = false, enforce = false } = options || {};

  if (errors > 0 && (checkOnly || enforce)) {
    return true;
  }

  return false;
}

export function printPostCheckMessage(
  summary: PreflightSummary,
  options?: PreflightOptions
): void {
  const { errors, warnings } = summary;
  const { checkOnly = false, enforce = false } = options || {};
  const isStrict = checkOnly || enforce;

  if (errors > 0) {
    if (isStrict) {
      log.error(
        chalkError(
          `❌ Blocking execution due to ${errors} error${errors !== 1 ? "s" : ""}.`
        )
      );
      if (!enforce) {
        log.warn(
          chalkWarning(
            `⚠️ Preflight is in check-only mode. To proceed despite errors, remove --preflight-check-only.`
          )
        );
      }
    } else {
      log.warn(
        chalkWarning(
          `⚠️ ${errors} error${errors !== 1 ? "s" : ""} found. Preflight runs in advisory mode by default.`
        )
      );
      log.warn(
        chalkGrey(
          `   Use --preflight-check-only to validate only, or --enforce-preflight to block on errors.`
        )
      );
    }
  }

  if (warnings > 0 && errors === 0) {
    log.warn(
      chalkWarning(
        `⚠️ ${warnings} warning${warnings !== 1 ? "s" : ""} found.`
      )
    );
  }

  if (errors === 0 && warnings === 0) {
    log.success(chalkSuccess("✅ All preflight checks passed."));
  }
}
