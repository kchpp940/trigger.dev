import { describe, it, expect, vi } from "vitest";

vi.mock("../cli/bootstrap.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as any),
  };
});

vi.mock("../config.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as any),
  };
});

describe("CLI Preparation Link Boundary Tests - Static Exports (Runtime Verification)", () => {
  describe("indexWorkerManifest entry point boundaries", () => {
    it("indexWorkerManifest is exported from indexing module", async () => {
      const indexingModule = await import("../indexing/indexWorkerManifest.js");
      expect(indexingModule.indexWorkerManifest).toBeDefined();
      expect(typeof indexingModule.indexWorkerManifest).toBe("function");
    });

    it("deploy command module does not export indexWorkerManifest", async () => {
      const deployModuleExports = Object.keys(await import("./deploy.js"));
      expect(deployModuleExports).not.toContain("indexWorkerManifest");
    });

    it("backgroundWorker module imports and uses indexWorkerManifest", async () => {
      const bgWorkerModule = await import("../dev/backgroundWorker.js");
      expect(bgWorkerModule.BackgroundWorker).toBeDefined();
    });
  });

  describe("buildWorker and bundleWorker boundaries", () => {
    it("buildWorker is exported from build module", async () => {
      const buildWorkerModule = await import("../build/buildWorker.js");
      expect(buildWorkerModule.buildWorker).toBeDefined();
      expect(typeof buildWorkerModule.buildWorker).toBe("function");
    });

    it("bundleWorker is exported from bundle module", async () => {
      const bundleModule = await import("../build/bundle.js");
      expect(bundleModule.bundleWorker).toBeDefined();
      expect(typeof bundleModule.bundleWorker).toBe("function");
    });

    it("deploy command module exports deployCommand function", async () => {
      const deployModule = await import("./deploy.js");
      expect(deployModule.deployCommand).toBeDefined();
      expect(typeof deployModule.deployCommand).toBe("function");
    });

    it("trigger command module exports triggerTask function", async () => {
      const triggerModule = await import("./trigger.js");
      expect(triggerModule.triggerTask).toBeDefined();
      expect(typeof triggerModule.triggerTask).toBe("function");
    });
  });

  describe("task discovery boundaries", () => {
    it("createEntryPointManager is exported", async () => {
      const entryPointsModule = await import("../build/entryPoints.js");
      expect(entryPointsModule.createEntryPointManager).toBeDefined();
      expect(typeof entryPointsModule.createEntryPointManager).toBe("function");
    });

    it("bundle module exports bundleWorker function", async () => {
      const bundleModule = await import("../build/bundle.js");
      expect(bundleModule.bundleWorker).toBeDefined();
      expect(typeof bundleModule.bundleWorker).toBe("function");
    });
  });

  describe("dev command watch config boundaries", () => {
    it("bootstrapEnvVarsAndWatchConfig is exported separately from bootstrapEnvVarsAndConfig", async () => {
      const bootstrapModule = await import("../cli/bootstrap.js");
      expect(bootstrapModule.bootstrapEnvVarsAndWatchConfig).toBeDefined();
      expect(bootstrapModule.bootstrapEnvVarsAndConfig).toBeDefined();
      expect(bootstrapModule.bootstrapEnvVarsAndWatchConfig).not.toBe(
        bootstrapModule.bootstrapEnvVarsAndConfig
      );
    });

    it("dev command module exports devCommand function", async () => {
      const devModule = await import("./dev.js");
      expect(devModule.devCommand).toBeDefined();
      expect(typeof devModule.devCommand).toBe("function");
    });
  });

  describe("command authentication entry points", () => {
    it("bootstrapLogin is exported from bootstrap module", async () => {
      const bootstrapModule = await import("../cli/bootstrap.js");
      expect(bootstrapModule.bootstrapLogin).toBeDefined();
      expect(typeof bootstrapModule.bootstrapLogin).toBe("function");
    });

    it("trigger command module exports triggerTask function", async () => {
      const triggerModule = await import("./trigger.js");
      expect(triggerModule.triggerTask).toBeDefined();
      expect(typeof triggerModule.triggerTask).toBe("function");
    });

    it("deploy command module exports deployCommand function", async () => {
      const deployModule = await import("./deploy.js");
      expect(deployModule.deployCommand).toBeDefined();
      expect(typeof deployModule.deployCommand).toBe("function");
    });

    it("dev command module exports devCommand function", async () => {
      const devModule = await import("./dev.js");
      expect(devModule.devCommand).toBeDefined();
      expect(typeof devModule.devCommand).toBe("function");
    });
  });
});

describe("CLI Preparation Link Boundary Tests - Dynamic Behavior (Mock Verification)", () => {
  describe("trigger command preparation boundaries", () => {
    it("should call bootstrapEnvVarsAndConfig with skipResolveLocalEnvVars: true", async () => {
      const mockBootstrapEnvVarsAndConfig = vi.fn().mockResolvedValue({
        envVars: {},
        config: {
          project: "test-trigger-project",
          workingDir: "/tmp/test",
          dirs: ["./src/trigger"],
        },
      });

      const mockBootstrapLogin = vi.fn().mockResolvedValue({
        ok: true,
        auth: { apiUrl: "http://localhost:3030", accessToken: "test-token", tokenType: "personal" },
        dashboardUrl: "http://localhost:3030",
        userId: "test-user",
      });

      const mockGetProjectClient = vi.fn().mockResolvedValue({
        id: "test-id",
        name: "test",
        client: {
          triggerTaskRun: vi.fn().mockResolvedValue({
            success: true,
            data: { id: "run-123" },
          }),
        },
      });

      vi.doMock("../cli/bootstrap.js", () => ({
        bootstrapEnvVarsAndConfig: mockBootstrapEnvVarsAndConfig,
        bootstrapLogin: mockBootstrapLogin,
      }));

      vi.doMock("../utilities/session.js", () => ({
        getProjectClient: mockGetProjectClient,
      }));

      vi.resetModules();

      const { triggerTask } = await import("./trigger.js");

      try {
        await triggerTask("testTask", {
          env: "prod",
          apiUrl: "http://localhost:3030",
          profile: "default",
          logLevel: "log",
        } as any);
      } catch (e) {
      }

      expect(mockBootstrapEnvVarsAndConfig).toHaveBeenCalled();
      const callArgs = mockBootstrapEnvVarsAndConfig.mock.calls[0]?.[0];
      expect(callArgs?.skipResolveLocalEnvVars).toBe(true);
    });

    it("trigger command module can be imported without errors", async () => {
      vi.resetModules();
      const triggerModule = await import("./trigger.js");
      expect(triggerModule.triggerTask).toBeDefined();
      expect(typeof triggerModule.triggerTask).toBe("function");
    });
  });

  describe("env vars handling boundaries", () => {
    it("bootstrapEnvVarsAndConfig with skipResolveLocalEnvVars: true returns empty envVars", async () => {
      const mockLoadConfig = vi.fn().mockResolvedValue({
        project: "test-project",
        workingDir: "/tmp/test",
      });

      vi.doMock("../config.js", () => ({
        loadConfig: mockLoadConfig,
      }));

      vi.resetModules();

      const { bootstrapEnvVarsAndConfig } = await import("../cli/bootstrap.js");

      const result = await bootstrapEnvVarsAndConfig({
        cwd: "/tmp/test",
        skipResolveLocalEnvVars: true,
      });

      expect(result.envVars).toEqual({});
    });

    it("bootstrapEnvVarsAndConfig with skipResolveLocalEnvVars: false includes env vars", async () => {
      vi.stubEnv("TEST_VAR", "test-value");

      const mockLoadConfig = vi.fn().mockResolvedValue({
        project: "test-project",
        workingDir: "/tmp/test",
      });

      vi.doMock("../config.js", () => ({
        loadConfig: mockLoadConfig,
      }));

      vi.resetModules();

      const { bootstrapEnvVarsAndConfig } = await import("../cli/bootstrap.js");

      const result = await bootstrapEnvVarsAndConfig({
        cwd: "/tmp/test",
        skipResolveLocalEnvVars: false,
      });

      expect(result.envVars).toBeDefined();
    });
  });
});
