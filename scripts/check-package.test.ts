import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("应在打包前提示缺失的构建产物和无效的兼容性 Node 目录", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "check-package-"));
  try {
    const main = "./dist/index.cjs";
    await Bun.write(join(cwd, "package.json"), JSON.stringify({ name: "example", version: "1.0.0", main, bin: main }));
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
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
