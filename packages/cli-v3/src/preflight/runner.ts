import type {
  PreflightCheckContext,
  PreflightOptions,
  PreflightSummary,
  PreflightExitCode,
} from "./types.js";
import { checkRegistry } from "./checkRegistry.js";
import {
  printPreflightSummary,
  shouldBlockExecution,
  printPostCheckMessage,
  getPreflightExitCode,
} from "./printer.js";
import { logger } from "../utilities/logger.js";

export interface RunPreflightOptions extends PreflightOptions {
  cwd: string;
  envFile?: string;
  configFile?: string;
  projectRef?: string;
  silent?: boolean;
}

export interface RunPreflightResult {
  summary: PreflightSummary;
  shouldBlock: boolean;
  exitCode: PreflightExitCode;
}

export async function runPreflight(
  options: RunPreflightOptions
): Promise<RunPreflightResult> {
  const context: PreflightCheckContext = {
    cwd: options.cwd,
    envFile: options.envFile,
    configFile: options.configFile,
    projectRef: options.projectRef,
  };

  const preflightOptions: PreflightOptions = {
    checkOnly: options.checkOnly,
    enforce: options.enforce,
  };

  logger.debug("Running preflight checks", { context, preflightOptions });

  const summary = await checkRegistry.runAll(context, preflightOptions);

  const shouldBlock = shouldBlockExecution(summary, preflightOptions);
  const exitCode = getPreflightExitCode(summary, preflightOptions);

  if (!options.silent) {
    printPreflightSummary(summary);
    printPostCheckMessage(summary, preflightOptions);
  }

  logger.debug("Preflight check complete", {
    shouldBlock,
    exitCode,
    errors: summary.errors,
    warnings: summary.warnings,
  });

  return {
    summary,
    shouldBlock,
    exitCode,
  };
}
