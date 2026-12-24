import { $ } from "bun";

// Changesets 会改写包信息和 changelog，并删除已使用的变更集。
const releaseFiles = [
  "bun.lock",
  ":(glob)packages/*/package.json",
  ":(glob)packages/*/CHANGELOG.md",
  ":(glob).changeset/*.md",
  ":(exclude).changeset/README.md"
];

const staged = await $`git -c core.quotePath=false diff --cached --name-only`.text();
const pending = staged || (await $`git -c core.quotePath=false status --porcelain -uall -- ${releaseFiles}`.text());
if (pending) {
  console.error(`请先处理以下${staged ? "暂存文件" : "发版文件的本地改动"}，再更新版本。\n${pending.trimEnd()}`);
  process.exit(1);
}

process.exitCode = (await $`changeset version ${process.argv.slice(2)}`.nothrow()).exitCode;
