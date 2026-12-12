import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const manifest = await Bun.file(join(root, "package.json")).json();
const isTemplate = manifest.repository?.url === "git+https://github.com/PerryFinn/create-npm-package.git";

test.skipIf(!isTemplate)("初始化后 README 和 CLI 应使用新项目名称，无需改写 CLI 源码和测试", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "init-template-"));
  try {
    const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
    for (const path of files.split("\0").filter(Boolean)) {
      await Bun.write(join(cwd, path), Bun.file(join(root, path)));
    }
    const git = (...args: string[]) => execFileSync("git", args, { cwd });
    git("init", "-q");
    git("add", ".");
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "initial");
    git("remote", "add", "origin", "https://github.com/BlueOak/Hello-Kit.git");
    execFileSync(process.execPath, ["scripts/init-template.ts", "--scope", "@oak-tools"], { cwd });

    expect(git("diff", "--name-only", "--", "packages/cli/src", "packages/cli/tests").toString()).toBe("");
    const help = execFileSync(process.execPath, ["packages/cli/src/index.ts", "--help"], { cwd, encoding: "utf8" });
    expect(help).toContain("Usage: hello-kit [options]");

    const readme = await Bun.file(join(cwd, "README.md")).text();
    expect(readme).not.toMatch(
      /模板|Use this template|init-template|@acme|acme\/my-tool|--frozen-lockfile|template-only/
    );
    expect(readme).toMatch(/^# hello-kit\r?\n\r?\n## 本地开发/);
    expect(readme).toMatch(/bun install\r?\nbun run ci/);
    expect(readme).toContain("bun.lock");
    expect(readme).toContain("bun run --filter @oak-tools/hello-kit test");
    expect(readme).toContain("bun run --filter @oak-tools/hello-kit-cli test");
    expect(readme).toContain("hello-kit --help");
    expect(readme).toMatch(/NPM_RELEASE_REPOSITORY.*BlueOak\/Hello-Kit/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
