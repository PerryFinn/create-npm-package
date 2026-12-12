import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { isDirectRun, main } from "../src/index.js";
import { run } from "../src/run.js";

describe("run", () => {
  it("应输出默认就绪信息", () => {
    const messages: string[] = [];
    const code = run([], (message: string) => {
      messages.push(message);
    });

    expect(code).toBe(0);
    expect(messages).toEqual(["perryfinn cli ready"]);
  });

  it.each(["--help", "-h"])("应为 %s 输出帮助信息", (flag) => {
    const messages: string[] = [];
    const code = run([flag], (message: string) => {
      messages.push(message);
    });

    expect(code).toBe(0);
    expect(messages[0]).toContain("Usage: perryfinn [options]");
    expect(messages[0]).toContain("-h, --help");
  });

  it.each([
    { args: ["--hepl"], invalid: "--hepl" },
    { args: ["build"], invalid: "build" },
    { args: ["--help", "--bad"], invalid: "--bad" },
    { args: [""], invalid: "" }
  ])("应拒绝无效参数 $args 并提示帮助命令", ({ args, invalid }) => {
    const write = vi.fn();
    const writeError = vi.fn();

    expect(run(args, write, writeError)).toBe(1);
    expect(write).not.toHaveBeenCalled();
    expect(writeError).toHaveBeenCalledWith(expect.stringContaining(`"${invalid}"`));
    expect(writeError).toHaveBeenCalledWith(expect.stringContaining("perryfinn --help"));
  });
});

describe("main", () => {
  it("应把参数交给 CLI runner 处理", () => {
    const messages: string[] = [];
    const code = main(["--help"], (message: string) => {
      messages.push(message);
    });

    expect(code).toBe(0);
    expect(messages[0]).toContain("Usage: perryfinn [options]");
  });

  it("应识别通过符号链接路径直接执行的入口", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "perryfinn-cli-entry-"));

    try {
      const realEntry = join(tempDir, "index.cjs");
      const linkedEntry = join(tempDir, "linked-index.cjs");
      await writeFile(realEntry, "");
      await symlink(realEntry, linkedEntry);

      expect(isDirectRun(linkedEntry, pathToFileURL(realEntry).href)).toBe(true);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("当入口路径无法解析时应返回 false", () => {
    const moduleUrl = pathToFileURL(process.cwd()).href;

    expect(isDirectRun(undefined, moduleUrl)).toBe(false);
    expect(isDirectRun("/path/that/does/not/exist", moduleUrl)).toBe(false);
  });
});
