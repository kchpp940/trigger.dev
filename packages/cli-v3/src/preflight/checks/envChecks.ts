import type { PreflightCheck, PreflightCheckContext, PreflightCheckResultItem } from "../types.js";

const triggerApiKeyCheck: PreflightCheck = {
  id: "env.triggerApiKey",
  category: "environment",
  severity: "warning",
  title: "TRIGGER_API_KEY Check",
  description: "Check if TRIGGER_API_KEY is set",
  async run(_context: PreflightCheckContext): Promise<PreflightCheckResultItem> {
    const apiKey = process.env.TRIGGER_API_KEY;

    if (apiKey && apiKey.length > 0) {
      return {
        ok: true,
        checkId: "env.triggerApiKey",
        category: "environment",
        severity: "warning",
        title: "TRIGGER_API_KEY Set",
        message: "TRIGGER_API_KEY is configured",
      };
    }

    return {
      ok: false,
      checkId: "env.triggerApiKey",
      category: "environment",
      severity: "warning",
      title: "TRIGGER_API_KEY Not Set",
      message: "TRIGGER_API_KEY environment variable is not set. You may need to login or configure it.",
      fixes: [
        {
          type: "command",
          description: "Login to Trigger.dev",
          command: "npx trigger.dev@v3 login",
        },
        {
          type: "manual",
          description: "Or set the environment variable",
          instruction: "Add TRIGGER_API_KEY to your .env file or environment",
        },
      ],
    };
  },
};

const dotEnvCheck: PreflightCheck = {
  id: "env.dotEnv",
  category: "environment",
  severity: "warning",
  title: ".env File Check",
  description: "Check for .env file presence",
  async run(context: PreflightCheckContext): Promise<PreflightCheckResultItem> {
    if (context.envFile) {
      return {
        ok: true,
        checkId: "env.dotEnv",
        category: "environment",
        severity: "warning",
        title: "Env File Specified",
        message: `Using custom env file: ${context.envFile}`,
      };
    }

    return {
      ok: true,
      checkId: "env.dotEnv",
      category: "environment",
      severity: "warning",
      title: "Default Env File",
      message: "Will use default .env file location if it exists",
    };
  },
};

export const envChecks: PreflightCheck[] = [
  triggerApiKeyCheck,
  dotEnvCheck,
];
