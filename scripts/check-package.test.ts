import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkCliOutput } from "./check-package";

test("应核对完整的 CLI 命令名和未知参数的退出码与错误提示", () => {
  const command = "demo.tool-cli";
  const help = `Usage: ${command} [options]`;
  const stderr = "Unknown argument: --hepl";
  expect(() => checkCliOutput(command, help, 1, stderr)).not.toThrow();
  expect(() => checkCliOutput(command, `Usage: ${command}-old`, 1, stderr)).toThrow("Usage");
  expect(() => checkCliOutput(command, help, 0, stderr)).toThrow("exit");
  expect(() => checkCliOutput(command, help, 1, "")).toThrow("stderr");
});

test("应在打包前提示缺失的构建产物和无效的兼容性 Node 目录", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "check-package-"));
  try {
    const main = "./dist/index.cjs";
    const manifest = { name: "example", version: "1.0.0", main };
    await Bun.write(join(cwd, "package.json"), JSON.stringify({ ...manifest, bin: main }));
    const check = (nodeDir?: string) =>
      Bun.spawnSync([process.execPath, join(import.meta.dir, "check-package.ts")], {
        cwd,
        env: { ...process.env, CLI_COMPAT_NODE_DIR: nodeDir }
      });

    const unbuilt = check();
    expect(unbuilt.exitCode).toBe(1);
    expect(unbuilt.stderr.toString()).toContain("example");
    expect(unbuilt.stderr.toString()).toContain(main);
    expect(unbuilt.stderr.toString()).toContain("bun run build");

    await Bun.write(join(cwd, main), "#!/usr/bin/env node\n");
    const invalid = check(join(cwd, "missing"));
    expect(invalid.exitCode).toBe(1);
    expect(invalid.stderr.toString()).toContain("CLI_COMPAT_NODE_DIR");
    expect(invalid.stdout.toString()).toBe("");

    for (const [field, missing] of [
      [{ types: "./dist/index.d.ts" }, "./dist/index.d.ts"],
      [{ exports: { ".": { import: { types: "./dist/index.d.ts" } } } }, "./dist/index.d.ts"],
      [{ exports: { ".": { require: { types: "./dist/index.d.cts" } } } }, "./dist/index.d.cts"],
      [{ bin: "./dist/cli.cjs" }, "./dist/cli.cjs"],
      [{ bin: { example: main, other: "./dist/other.cjs" } }, "./dist/other.cjs"]
    ] as const) {
      await Bun.write(join(cwd, "package.json"), JSON.stringify({ ...manifest, ...field }));
      const result = check();
      expect(result.exitCode).toBe(1);
      expect(result.stdout.toString()).toBe("");
      expect(result.stderr.toString()).toContain(`example is missing ${missing}. Run \`bun run build\` first.`);
    }
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
