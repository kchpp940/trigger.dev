import { access } from "node:fs/promises";
import type { PreflightCheck, PreflightCheckContext, PreflightCheckResultItem } from "../types.js";
import { resolve } from "node:path";

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

const configExistsCheck: PreflightCheck = {
  id: "config.exists",
  category: "config",
  severity: "warning",
  title: "Config File Exists",
  description: "Check if trigger.config.ts exists",
  async run(context: PreflightCheckContext): Promise<PreflightCheckResultItem> {
    const configPath = resolve(context.cwd, context.configFile || "trigger.config.ts");
    const exists = await fileExists(configPath);

    if (exists) {
      return {
        ok: true,
        checkId: "config.exists",
        category: "config",
        severity: "warning",
        title: "Config File Exists",
        message: `Found config at ${configPath}`,
      };
    }

    return {
      ok: false,
      checkId: "config.exists",
      category: "config",
      severity: "warning",
      title: "Config File Not Found",
      message: `No trigger.config.ts found in ${context.cwd}. The CLI will try to infer project settings.`,
      fixes: [
        {
          type: "command",
          description: "Initialize a new Trigger.dev project",
          command: "npx trigger.dev@v3 init",
        },
        {
          type: "manual",
          description: "Or create config manually",
          instruction: "Create a trigger.config.ts file in your project root",
        },
      ],
    };
  },
};

const projectRefCheck: PreflightCheck = {
  id: "config.projectRef",
  category: "config",
  severity: "warning",
  title: "Project Reference",
  description: "Check if project ref is configured",
  async run(context: PreflightCheckContext): Promise<PreflightCheckResultItem> {
    if (context.projectRef) {
      return {
        ok: true,
        checkId: "config.projectRef",
        category: "config",
        severity: "warning",
        title: "Project Reference",
        message: `Using project ref: ${context.projectRef}`,
      };
    }

    return {
      ok: false,
      checkId: "config.projectRef",
      category: "config",
      severity: "warning",
      title: "Project Reference Not Set",
      message: "No project ref specified. The CLI will try to read from config or environment.",
      fixes: [
        {
          type: "manual",
          description: "Specify project in trigger.config.ts",
          instruction: 'Add `project: "my-org/my-project"` to your config',
        },
        {
          type: "command",
          description: "Or pass via command line",
          command: "--project-ref my-org/my-project",
        },
      ],
    };
  },
};

export const configChecks: PreflightCheck[] = [
  configExistsCheck,
  projectRefCheck,
];
