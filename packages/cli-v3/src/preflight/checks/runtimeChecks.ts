import type { PreflightCheck, PreflightCheckContext, PreflightCheckResultItem } from "../types.js";

function getNodeVersion(): string {
  return process.versions.node;
}

function parseVersion(version: string): { major: number; minor: number } {
  const match = version.match(/^v?(\d+)\.(\d+)/);
  if (!match) return { major: 0, minor: 0 };
  return { major: parseInt(match[1], 10), minor: parseInt(match[2], 10) };
}

function isNodeVersionSupported(version: string): boolean {
  const { major, minor } = parseVersion(version);
  if (major === 18) return minor >= 20;
  if (major >= 20) return true;
  return false;
}

const nodeVersionCheck: PreflightCheck = {
  id: "runtime.nodeVersion",
  category: "runtime",
  severity: "warning",
  title: "Node.js Version",
  description: "Check if Node.js version is supported",
  async run(_context: PreflightCheckContext): Promise<PreflightCheckResultItem> {
    const version = getNodeVersion();
    const supported = isNodeVersionSupported(version);

    if (supported) {
      return {
        ok: true,
        checkId: "runtime.nodeVersion",
        category: "runtime",
        severity: "warning",
        title: "Node.js Version OK",
        message: `Node.js v${version} is supported`,
      };
    }

    return {
      ok: false,
      checkId: "runtime.nodeVersion",
      category: "runtime",
      severity: "warning",
      title: "Node.js Version May Be Unsupported",
      message: `Node.js v${version} is below the recommended minimum (18.20+ or 20+). Some features may not work correctly.`,
      fixes: [
        {
          type: "manual",
          description: "Upgrade Node.js",
          instruction: "Install Node.js 18.20+ or 20+ using nvm, n, or your system package manager",
        },
      ],
    };
  },
};

const platformCheck: PreflightCheck = {
  id: "runtime.platform",
  category: "runtime",
  severity: "warning",
  title: "Platform Check",
  description: "Check the current platform",
  async run(_context: PreflightCheckContext): Promise<PreflightCheckResultItem> {
    const platform = process.platform;
    const arch = process.arch;

    return {
      ok: true,
      checkId: "runtime.platform",
      category: "runtime",
      severity: "warning",
      title: "Platform Info",
      message: `Running on ${platform} (${arch})`,
    };
  },
};

export const runtimeChecks: PreflightCheck[] = [
  nodeVersionCheck,
  platformCheck,
];
