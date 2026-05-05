import { ResolvedConfig } from "@trigger.dev/core/v3/build";
import { loadConfig, watchConfig } from "../config.js";
import { chalkError } from "../utilities/cliOutput.js";
import { resolveLocalEnvVars } from "../utilities/localEnvVars.js";
import { logger } from "../utilities/logger.js";
import { LoginResult, LoginResultOk } from "../utilities/session.js";
import { login } from "../commands/login.js";

function resolveEnvVarsAndGetProjectRef(
  options: {
    envFile?: string;
    projectRef?: string;
    skipResolveLocalEnvVars?: boolean;
  }
): { envVars: Record<string, string>; projectRef: string | undefined } {
  const envVars = options.skipResolveLocalEnvVars
    ? {}
    : resolveLocalEnvVars(options.envFile);

  if (envVars.TRIGGER_PROJECT_REF) {
    logger.debug("Using project ref from env", { ref: envVars.TRIGGER_PROJECT_REF });
  }

  const projectRef = options.projectRef ?? envVars.TRIGGER_PROJECT_REF;

  return { envVars, projectRef };
}

export async function bootstrapEnvVarsAndConfig(
  options: {
    cwd?: string;
    envFile?: string;
    projectRef?: string;
    configFile?: string;
    warn?: boolean;
    skipResolveLocalEnvVars?: boolean;
  }
): Promise<{
  envVars: Record<string, string>;
  config: ResolvedConfig;
}> {
  const cwd = options.cwd ?? process.cwd();
  const { envVars, projectRef } = resolveEnvVarsAndGetProjectRef({
    envFile: options.envFile,
    projectRef: options.projectRef,
    skipResolveLocalEnvVars: options.skipResolveLocalEnvVars,
  });

  const config = await loadConfig({
    cwd,
    overrides: { project: projectRef },
    configFile: options.configFile,
    warn: options.warn,
  });

  logger.debug("Resolved config", config);

  return { envVars, config };
}

export async function bootstrapEnvVarsAndWatchConfig(
  options: {
    cwd?: string;
    envFile?: string;
    projectRef?: string;
    configFile?: string;
    onConfigUpdate: (config: ResolvedConfig) => void;
    debounce?: number;
  }
): Promise<{
  envVars: Record<string, string>;
  watcher: Awaited<ReturnType<typeof watchConfig>>;
}> {
  const cwd = options.cwd ?? process.cwd();
  const { envVars, projectRef } = resolveEnvVarsAndGetProjectRef({
    envFile: options.envFile,
    projectRef: options.projectRef,
  });

  const watcher = await watchConfig({
    cwd,
    onUpdate: options.onConfigUpdate,
    debounce: options.debounce,
    overrides: { project: projectRef },
    configFile: options.configFile,
  });

  logger.debug("Initial config", watcher.config);

  return { envVars, watcher };
}

export async function bootstrapLogin(
  options: {
    apiUrl?: string;
    profile: string;
    silent?: boolean;
  }
): Promise<LoginResultOk> {
  const authorization = await login({
    embedded: true,
    defaultApiUrl: options.apiUrl,
    profile: options.profile,
    silent: options.silent,
  });

  if (!authorization.ok) {
    throw createLoginError(authorization);
  }

  return authorization;
}

type LoginResultError = LoginResult & { ok: false };

function createLoginError(authorization: LoginResult): Error {
  if (!authorization.ok) {
    const errorAuth = authorization as LoginResultError;
    if (errorAuth.error === "fetch failed") {
      return new Error(
        `Failed to connect to ${errorAuth.auth?.apiUrl}. Are you sure it's the correct URL?`
      );
    } else {
      return new Error(
        `You must login first. Use the \`login\` CLI command.\n\n${errorAuth.error}`
      );
    }
  }
  return new Error("Unknown login error");
}

export function handleLoginErrorForDev(authorization: LoginResult): void {
  if (!authorization.ok) {
    const errorAuth = authorization as LoginResultError;
    if (errorAuth.error === "fetch failed") {
      logger.log(
        `${chalkError(
          "X Error:"
        )} Connecting to the server failed. Please check your internet connection or contact eric@trigger.dev for help.`
      );
    } else {
      logger.log(
        `${chalkError("X Error:")} You must login first. Use the \`login\` CLI command.\n\n${
          errorAuth.error
        }`
      );
    }
    process.exitCode = 1;
  }
}
