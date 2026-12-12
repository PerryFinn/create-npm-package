import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";

test("版本提交应同步 bun.lock，已有锁文件或暂存区改动时应先停止", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "release-version-"));
  try {
    const root = resolve(import.meta.dir, "..");
    const { scripts } = await Bun.file(join(root, "package.json")).json();
    const manifest = {
      private: true,
      workspaces: ["packages/*"],
      scripts: { "release:version": scripts["release:version"] }
    };
    await Bun.write(join(cwd, "package.json"), JSON.stringify(manifest));
    await Bun.write(join(cwd, "packages/demo/package.json"), '{"name":"demo","version":"1.0.0"}\n');
    for (const path of [".changeset/config.json", ".changeset/changeset.commit.cjs"]) {
      await Bun.write(join(cwd, path), Bun.file(join(root, path)));
    }
    await Bun.write(join(cwd, ".changeset/bump.md"), "---\ndemo: patch\n---\n\n修复示例。\n");
    execFileSync(process.execPath, ["install", "--lockfile-only", "--ignore-scripts"], { cwd, stdio: "pipe" });

    const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
    git("init", "-q");
    git("config", "user.name", "Test");
    git("config", "user.email", "test@example.com");
    git("add", ".");
    git("commit", "-qm", "initial");

    const release = () =>
      Bun.spawnSync([process.execPath, "run", "release:version"], {
        cwd,
        env: { ...process.env, PATH: [join(root, "node_modules/.bin"), process.env.PATH].join(delimiter) }
      });
    await Bun.write(join(cwd, "bun.lock"), "\n");
    expect(release().exitCode).toBe(1);
    expect(git("status", "--porcelain")).toBe("M bun.lock");
    git("restore", "bun.lock");
    await Bun.write(join(cwd, "README.md"), "Unrelated\n");
    git("add", "README.md");
    expect(release().exitCode).toBe(1);
    expect(git("status", "--porcelain")).toBe("A  README.md");
    git("restore", "--staged", "README.md");

    const result = release();
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    expect(git("rev-list", "--count", "HEAD")).toBe("2");
    expect(git("show", "HEAD:bun.lock")).toContain('"version": "1.0.1"');
    expect(git("log", "-1", "--format=%B")).toBe("chore(release): 更新包版本\n\ndemo@1.0.1");
    expect(git("status", "--porcelain")).toBe("?? README.md");
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
