export {
  PreflightSeverity,
  PreflightCategory,
  PreflightFix,
  PreflightCheckResultItem,
  PreflightCheckContext,
  PreflightCheck,
  PreflightSummary,
  PreflightOptions,
  PreflightExitCode,
} from "./types.js";

export { CheckRegistry, checkRegistry } from "./checkRegistry.js";
export {
  printPreflightSummary,
  getPreflightExitCode,
  shouldBlockExecution,
  printPostCheckMessage,
} from "./printer.js";

export {
  RunPreflightOptions,
  RunPreflightResult,
  runPreflight,
} from "./runner.js";

export {
  configChecks,
  envChecks,
  runtimeChecks,
} from "./checks/index.js";

import { checkRegistry } from "./checkRegistry.js";
import {
  configChecks,
  envChecks,
  runtimeChecks,
} from "./checks/index.js";

for (const check of [
  ...configChecks,
  ...envChecks,
  ...runtimeChecks,
]) {
  checkRegistry.register(check);
}

export { checkRegistry as default };
