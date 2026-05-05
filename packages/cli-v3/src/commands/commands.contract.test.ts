import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CLI_V3_SRC = path.resolve(__dirname, "..");

function readFileContent(filePath: string): string {
  return fs.readFileSync(filePath, "utf-8");
}

function hasImportStatement(content: string, moduleName: string): boolean {
  const pattern1 = `from "${moduleName}"`;
  const pattern2 = `from '${moduleName}'`;
  const pattern3 = `from "${moduleName}.js"`;
  const pattern4 = `from '${moduleName}.js'`;
  return (
    content.includes(pattern1) ||
    content.includes(pattern2) ||
    content.includes(pattern3) ||
    content.includes(pattern4)
  );
}

function hasImportWithNamed(content: string, moduleName: string, namedImport: string): boolean {
  const hasModule = hasImportStatement(content, moduleName);
  if (!hasModule) return false;
  const importLines = content
    .split("\n")
    .filter((line) => line.includes("import") && (line.includes(`"${moduleName}`) || line.includes(`'${moduleName}`) || line.includes(`"${moduleName}.js`) || line.includes(`'${moduleName}.js`)));
  return importLines.some((line) => line.includes(namedImport));
}

function hasFunctionCall(content: string, functionName: string): boolean {
  return content.includes(`${functionName}(`);
}

describe("CLI 命令边界契约测试", () => {
  describe("bootstrap.ts 共享模块", () => {
    const bootstrapPath = path.join(CLI_V3_SRC, "cli", "bootstrap.ts");
    const bootstrapContent = readFileContent(bootstrapPath);

    it("应该导出 bootstrapEnvVarsAndConfig 函数", () => {
      expect(bootstrapContent.includes("export async function bootstrapEnvVarsAndConfig")).toBe(true);
    });

    it("应该导出 bootstrapEnvVarsAndWatchConfig 函数", () => {
      expect(bootstrapContent.includes("export async function bootstrapEnvVarsAndWatchConfig")).toBe(true);
    });

    it("应该导出 bootstrapLogin 函数", () => {
      expect(bootstrapContent.includes("export async function bootstrapLogin")).toBe(true);
    });

    it("应该定义 skipResolveLocalEnvVars 参数来控制是否解析本地 env", () => {
      expect(bootstrapContent.includes("skipResolveLocalEnvVars?: boolean")).toBe(true);
      expect(bootstrapContent.includes("options.skipResolveLocalEnvVars")).toBe(true);
    });

    it("projectRef 优先级应该是: options.projectRef ?? envVars.TRIGGER_PROJECT_REF", () => {
      expect(bootstrapContent.includes("options.projectRef ?? envVars.TRIGGER_PROJECT_REF")).toBe(true);
    });

    it("应该从 localEnvVars 导入 resolveLocalEnvVars", () => {
      expect(hasImportWithNamed(bootstrapContent, "../utilities/localEnvVars", "resolveLocalEnvVars")).toBe(
        true
      );
    });

    it("不应该从 dotEnv 导入 loadDotEnvVars（这个由各命令自己决定）", () => {
      expect(hasImportStatement(bootstrapContent, "../utilities/dotEnv")).toBe(false);
    });
  });

  describe("trigger 命令", () => {
    const triggerPath = path.join(CLI_V3_SRC, "commands", "trigger.ts");
    const triggerContent = readFileContent(triggerPath);

    describe("导入边界", () => {
      it("不应该直接导入 resolveLocalEnvVars", () => {
        expect(hasImportStatement(triggerContent, "../utilities/localEnvVars")).toBe(false);
      });

      it("不应该直接导入 loadDotEnvVars", () => {
        expect(hasImportStatement(triggerContent, "../utilities/dotEnv")).toBe(false);
      });

      it("不应该导入 buildWorker 或 bundleWorker", () => {
        expect(hasImportStatement(triggerContent, "../build/buildWorker")).toBe(false);
        expect(hasImportStatement(triggerContent, "../build/bundle")).toBe(false);
      });

      it("不应该导入 indexWorkerManifest", () => {
        expect(hasImportStatement(triggerContent, "../indexing/indexWorkerManifest")).toBe(false);
      });
    });

    describe("bootstrap 调用边界", () => {
      it("应该调用 bootstrapEnvVarsAndConfig 并传入 skipResolveLocalEnvVars: true", () => {
        expect(triggerContent.includes("bootstrapEnvVarsAndConfig")).toBe(true);
        expect(triggerContent.includes("skipResolveLocalEnvVars: true")).toBe(true);
      });

      it("不应该调用 bootstrapEnvVarsAndWatchConfig（这是 dev 用的）", () => {
        expect(triggerContent.includes("bootstrapEnvVarsAndWatchConfig(")).toBe(false);
      });

      it("不应该有 resolveLocalEnvVars 的直接调用", () => {
        expect(hasFunctionCall(triggerContent, "resolveLocalEnvVars")).toBe(false);
      });

      it("不应该有 loadDotEnvVars 的直接调用", () => {
        expect(hasFunctionCall(triggerContent, "loadDotEnvVars")).toBe(false);
      });

      it("不应该有 buildWorker 的直接调用", () => {
        expect(hasFunctionCall(triggerContent, "buildWorker")).toBe(false);
      });

      it("不应该有 bundleWorker 的直接调用", () => {
        expect(hasFunctionCall(triggerContent, "bundleWorker")).toBe(false);
      });

      it("不应该有 indexWorkerManifest 的直接调用", () => {
        expect(hasFunctionCall(triggerContent, "indexWorkerManifest")).toBe(false);
      });
    });

    describe("流程边界", () => {
      it("应该调用 bootstrapLogin 进行认证", () => {
        expect(triggerContent.includes("bootstrapLogin")).toBe(true);
      });

      it("应该调用 getProjectClient 获取项目客户端", () => {
        expect(triggerContent.includes("getProjectClient")).toBe(true);
      });

      it("应该调用 client.triggerTaskRun 触发任务", () => {
        expect(triggerContent.includes("triggerTaskRun")).toBe(true);
      });

      it("不应该包含任何与构建相关的逻辑（如 archive、buildImage 等）", () => {
        expect(triggerContent.includes("buildImage")).toBe(false);
        expect(triggerContent.includes("createContextArchive")).toBe(false);
        expect(triggerContent.includes("buildManifest")).toBe(false);
      });
    });
  });

  describe("dev 命令", () => {
    const devPath = path.join(CLI_V3_SRC, "commands", "dev.ts");
    const devContent = readFileContent(devPath);

    describe("导入边界", () => {
      it("不应该直接导入 resolveLocalEnvVars（通过 bootstrap 间接使用）", () => {
        expect(hasImportStatement(devContent, "../utilities/localEnvVars")).toBe(false);
      });

      it("不应该直接导入 loadDotEnvVars", () => {
        expect(hasImportStatement(devContent, "../utilities/dotEnv")).toBe(false);
      });

      it("不应该直接导入 buildWorker 或 bundleWorker", () => {
        expect(hasImportStatement(devContent, "../build/buildWorker")).toBe(false);
        expect(hasImportStatement(devContent, "../build/bundle")).toBe(false);
      });
    });

    describe("bootstrap 调用边界", () => {
      it("应该调用 bootstrapEnvVarsAndWatchConfig 而不是 bootstrapEnvVarsAndConfig", () => {
        expect(devContent.includes("bootstrapEnvVarsAndWatchConfig")).toBe(true);
        expect(devContent.includes("bootstrapEnvVarsAndConfig(")).toBe(false);
      });

      it("不应该有 resolveLocalEnvVars 的直接调用", () => {
        expect(hasFunctionCall(devContent, "resolveLocalEnvVars")).toBe(false);
      });

      it("不应该有 loadDotEnvVars 的直接调用", () => {
        expect(hasFunctionCall(devContent, "loadDotEnvVars")).toBe(false);
      });

      it("不应该有 buildWorker 的直接调用", () => {
        expect(hasFunctionCall(devContent, "buildWorker")).toBe(false);
      });
    });

    describe("流程边界", () => {
      it("应该调用 login 进行认证（不是 bootstrapLogin）", () => {
        expect(devContent.includes("login(")).toBe(true);
        expect(devContent.includes("bootstrapLogin(")).toBe(false);
      });

      it("应该调用 handleLoginErrorForDev 处理登录错误", () => {
        expect(devContent.includes("handleLoginErrorForDev")).toBe(true);
      });

      it("应该调用 startDevSession 启动开发会话", () => {
        expect(devContent.includes("startDevSession")).toBe(true);
      });

      it("应该传入 envFile 参数到 bootstrapEnvVarsAndWatchConfig", () => {
        expect(devContent.includes("envFile: options.envFile")).toBe(true);
      });

      it("应该传入 projectRef 参数到 bootstrapEnvVarsAndWatchConfig", () => {
        expect(devContent.includes("projectRef: options.projectRef")).toBe(true);
      });

      it("不应该包含任何与部署相关的逻辑", () => {
        expect(devContent.includes("buildImage")).toBe(false);
        expect(devContent.includes("createContextArchive")).toBe(false);
        expect(devContent.includes("initializeDeployment")).toBe(false);
      });
    });
  });

  describe("deploy 命令", () => {
    const deployPath = path.join(CLI_V3_SRC, "commands", "deploy.ts");
    const deployContent = readFileContent(deployPath);

    describe("导入边界", () => {
      it("应该从 dotEnv 导入 loadDotEnvVars", () => {
        expect(hasImportWithNamed(deployContent, "../utilities/dotEnv", "loadDotEnvVars")).toBe(true);
      });

      it("不应该直接导入 resolveLocalEnvVars（通过 bootstrap 间接使用）", () => {
        expect(hasImportStatement(deployContent, "../utilities/localEnvVars")).toBe(false);
      });

      it("应该导入 buildWorker", () => {
        expect(hasImportWithNamed(deployContent, "../build/buildWorker", "buildWorker")).toBe(true);
      });

      it("不应该导入 indexWorkerManifest", () => {
        expect(hasImportStatement(deployContent, "../indexing/indexWorkerManifest")).toBe(false);
      });
    });

    describe("bootstrap 调用边界", () => {
      it("应该调用 bootstrapEnvVarsAndConfig 而不是 bootstrapEnvVarsAndWatchConfig", () => {
        expect(deployContent.includes("bootstrapEnvVarsAndConfig(")).toBe(true);
        expect(deployContent.includes("bootstrapEnvVarsAndWatchConfig(")).toBe(false);
      });

      it("应该调用 bootstrapLogin 进行认证", () => {
        expect(deployContent.includes("bootstrapLogin")).toBe(true);
      });

      it("应该有 loadDotEnvVars 的直接调用", () => {
        expect(hasFunctionCall(deployContent, "loadDotEnvVars")).toBe(true);
      });

      it("不应该有 resolveLocalEnvVars 的直接调用", () => {
        expect(hasFunctionCall(deployContent, "resolveLocalEnvVars")).toBe(false);
      });

      it("应该有 buildWorker 的直接调用", () => {
        expect(hasFunctionCall(deployContent, "buildWorker")).toBe(true);
      });

      it("loadDotEnvVars 应该在 bootstrapEnvVarsAndConfig 之后调用", () => {
        const bootstrapIndex = deployContent.indexOf("bootstrapEnvVarsAndConfig(");
        const loadDotEnvVarsIndex = deployContent.indexOf("loadDotEnvVars(");
        expect(bootstrapIndex).toBeGreaterThan(0);
        expect(loadDotEnvVarsIndex).toBeGreaterThan(0);
        expect(loadDotEnvVarsIndex).toBeGreaterThan(bootstrapIndex);
      });

      it("buildWorker 应该在 loadDotEnvVars 之后调用", () => {
        const loadDotEnvVarsIndex = deployContent.indexOf("loadDotEnvVars(");
        const buildWorkerIndex = deployContent.indexOf("buildWorker(");
        expect(loadDotEnvVarsIndex).toBeGreaterThan(0);
        expect(buildWorkerIndex).toBeGreaterThan(0);
        expect(buildWorkerIndex).toBeGreaterThan(loadDotEnvVarsIndex);
      });
    });

    describe("流程边界", () => {
      it("应该调用 buildImage 构建镜像", () => {
        expect(deployContent.includes("buildImage")).toBe(true);
      });

      it("应该调用 createContextArchive 创建部署上下文", () => {
        expect(deployContent.includes("createContextArchive")).toBe(true);
      });

      it("应该调用 initializeDeployment 初始化部署", () => {
        expect(deployContent.includes("initializeDeployment")).toBe(true);
      });

      it("应该调用 finalizeDeployment 完成部署", () => {
        expect(deployContent.includes("finalizeDeployment")).toBe(true);
      });

      it("buildWorker 应该传入 target: 'deploy'", () => {
        expect(deployContent.includes('target: "deploy"')).toBe(true);
      });

      it("应该传入 envFile 参数到 bootstrapEnvVarsAndConfig", () => {
        expect(deployContent.includes("envFile: options.envFile")).toBe(true);
      });

      it("应该传入 projectRef 参数到 bootstrapEnvVarsAndConfig", () => {
        expect(deployContent.includes("projectRef: options.projectRef")).toBe(true);
      });

      it("不应该传入 skipResolveLocalEnvVars: true（deploy 需要解析本地 env）", () => {
        expect(deployContent.includes("skipResolveLocalEnvVars: true")).toBe(false);
      });
    });
  });

  describe("indexWorkerManifest 边界", () => {
    const indexWorkerManifestPath = path.join(
      CLI_V3_SRC,
      "indexing",
      "indexWorkerManifest.ts"
    );
    const indexWorkerManifestContent = readFileContent(indexWorkerManifestPath);

    const backgroundWorkerPath = path.join(CLI_V3_SRC, "dev", "backgroundWorker.ts");
    const backgroundWorkerContent = readFileContent(backgroundWorkerPath);

    const managedIndexControllerPath = path.join(
      CLI_V3_SRC,
      "entryPoints",
      "managed-index-controller.ts"
    );
    const managedIndexControllerContent = readFileContent(managedIndexControllerPath);

    it("应该在 backgroundWorker.ts（dev 模式）中导入 indexWorkerManifest", () => {
      expect(hasImportStatement(backgroundWorkerContent, "../indexing/indexWorkerManifest")).toBe(true);
    });

    it("应该在 backgroundWorker.ts 中调用 indexWorkerManifest", () => {
      expect(hasFunctionCall(backgroundWorkerContent, "indexWorkerManifest")).toBe(true);
    });

    it("应该在 managed-index-controller.ts（云端部署索引器）中导入 indexWorkerManifest", () => {
      expect(
        hasImportStatement(managedIndexControllerContent, "../indexing/indexWorkerManifest")
      ).toBe(true);
    });

    it("应该在 managed-index-controller.ts 中调用 indexWorkerManifest", () => {
      expect(hasFunctionCall(managedIndexControllerContent, "indexWorkerManifest")).toBe(true);
    });

    it("不应该在 trigger.ts 中导入或调用", () => {
      const triggerPath = path.join(CLI_V3_SRC, "commands", "trigger.ts");
      const triggerContent = readFileContent(triggerPath);
      expect(hasImportStatement(triggerContent, "../indexing/indexWorkerManifest")).toBe(false);
      expect(hasFunctionCall(triggerContent, "indexWorkerManifest")).toBe(false);
    });

    it("不应该在 dev.ts 中直接导入或调用（通过 backgroundWorker 间接使用）", () => {
      const devPath = path.join(CLI_V3_SRC, "commands", "dev.ts");
      const devContent = readFileContent(devPath);
      expect(hasImportStatement(devContent, "../indexing/indexWorkerManifest")).toBe(false);
      expect(hasFunctionCall(devContent, "indexWorkerManifest")).toBe(false);
    });

    it("不应该在 deploy.ts 中导入或调用", () => {
      const deployPath = path.join(CLI_V3_SRC, "commands", "deploy.ts");
      const deployContent = readFileContent(deployPath);
      expect(hasImportStatement(deployContent, "../indexing/indexWorkerManifest")).toBe(false);
      expect(hasFunctionCall(deployContent, "indexWorkerManifest")).toBe(false);
    });
  });

  describe("projectRef 优先级规则", () => {
    const bootstrapPath = path.join(CLI_V3_SRC, "cli", "bootstrap.ts");
    const bootstrapContent = readFileContent(bootstrapPath);

    it("bootstrap 中应该定义优先级: options.projectRef ?? envVars.TRIGGER_PROJECT_REF", () => {
      expect(bootstrapContent.includes("options.projectRef ?? envVars.TRIGGER_PROJECT_REF")).toBe(true);
    });

    it("trigger 调用 bootstrapEnvVarsAndConfig 时应该传入 projectRef", () => {
      const triggerPath = path.join(CLI_V3_SRC, "commands", "trigger.ts");
      const triggerContent = readFileContent(triggerPath);
      expect(triggerContent.includes("projectRef: options.projectRef")).toBe(true);
    });

    it("trigger 调用 bootstrapEnvVarsAndConfig 时应该传入 skipResolveLocalEnvVars: true", () => {
      const triggerPath = path.join(CLI_V3_SRC, "commands", "trigger.ts");
      const triggerContent = readFileContent(triggerPath);
      expect(triggerContent.includes("skipResolveLocalEnvVars: true")).toBe(true);
    });

    it("dev 调用 bootstrapEnvVarsAndWatchConfig 时应该传入 envFile 和 projectRef", () => {
      const devPath = path.join(CLI_V3_SRC, "commands", "dev.ts");
      const devContent = readFileContent(devPath);
      expect(devContent.includes("envFile: options.envFile")).toBe(true);
      expect(devContent.includes("projectRef: options.projectRef")).toBe(true);
    });

    it("deploy 调用 bootstrapEnvVarsAndConfig 时应该传入 envFile 和 projectRef", () => {
      const deployPath = path.join(CLI_V3_SRC, "commands", "deploy.ts");
      const deployContent = readFileContent(deployPath);
      expect(deployContent.includes("envFile: options.envFile")).toBe(true);
      expect(deployContent.includes("projectRef: options.projectRef")).toBe(true);
    });
  });

  describe("三个命令的差异总结", () => {
    const triggerPath = path.join(CLI_V3_SRC, "commands", "trigger.ts");
    const devPath = path.join(CLI_V3_SRC, "commands", "dev.ts");
    const deployPath = path.join(CLI_V3_SRC, "commands", "deploy.ts");

    const triggerContent = readFileContent(triggerPath);
    const devContent = readFileContent(devPath);
    const deployContent = readFileContent(deployPath);

    it("trigger: skipResolveLocalEnvVars = true, dev/deploy: false", () => {
      expect(triggerContent.includes("skipResolveLocalEnvVars: true")).toBe(true);
      expect(devContent.includes("skipResolveLocalEnvVars")).toBe(false);
      expect(deployContent.includes("skipResolveLocalEnvVars")).toBe(false);
    });

    it("trigger 使用 bootstrapEnvVarsAndConfig, dev 使用 bootstrapEnvVarsAndWatchConfig", () => {
      expect(triggerContent.includes("bootstrapEnvVarsAndConfig(")).toBe(true);
      expect(devContent.includes("bootstrapEnvVarsAndWatchConfig(")).toBe(true);
      expect(deployContent.includes("bootstrapEnvVarsAndConfig(")).toBe(true);
    });

    it("只有 deploy 调用 loadDotEnvVars", () => {
      expect(hasFunctionCall(triggerContent, "loadDotEnvVars")).toBe(false);
      expect(hasFunctionCall(devContent, "loadDotEnvVars")).toBe(false);
      expect(hasFunctionCall(deployContent, "loadDotEnvVars")).toBe(true);
    });

    it("只有 deploy 调用 buildWorker", () => {
      expect(hasFunctionCall(triggerContent, "buildWorker")).toBe(false);
      expect(hasFunctionCall(devContent, "buildWorker")).toBe(false);
      expect(hasFunctionCall(deployContent, "buildWorker")).toBe(true);
    });

    it("trigger 和 deploy 使用 bootstrapLogin, dev 直接使用 login", () => {
      expect(hasFunctionCall(triggerContent, "bootstrapLogin")).toBe(true);
      expect(hasFunctionCall(deployContent, "bootstrapLogin")).toBe(true);
      expect(hasFunctionCall(devContent, "bootstrapLogin")).toBe(false);
      expect(hasFunctionCall(devContent, "login")).toBe(true);
    });
  });
});
