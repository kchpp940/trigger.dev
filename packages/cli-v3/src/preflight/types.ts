export type PreflightSeverity = "error" | "warning";

export type PreflightCategory = "config" | "environment" | "runtime";

export interface PreflightFix {
  type: "command" | "manual" | "link";
  description: string;
  command?: string;
  instruction?: string;
  url?: string;
}

export interface PreflightCheckResultItem {
  ok: boolean;
  checkId: string;
  category: PreflightCategory;
  severity: PreflightSeverity;
  title: string;
  message: string;
  fixes?: PreflightFix[];
}

export interface PreflightCheckContext {
  cwd: string;
  envFile?: string;
  configFile?: string;
  projectRef?: string;
}

export interface PreflightCheck {
  id: string;
  category: PreflightCategory;
  severity: PreflightSeverity;
  title: string;
  description: string;
  run: (context: PreflightCheckContext) => Promise<PreflightCheckResultItem>;
}

export interface PreflightSummary {
  total: number;
  passed: number;
  errors: number;
  warnings: number;
  results: PreflightCheckResultItem[];
  durationMs: number;
}

export interface PreflightOptions {
  checkOnly?: boolean;
  enforce?: boolean;
}

export const PreflightExitCode = {
  SUCCESS: 0,
  ERROR: 1,
} as const;

export type PreflightExitCode = (typeof PreflightExitCode)[keyof typeof PreflightExitCode];
