const { execFileSync } = require("node:child_process");

module.exports = {
  getAddMessage(changeset) {
    return `docs(changeset): 添加变更集\n\n${changeset.summary}`;
  },
  getVersionMessage({ releases }) {
    // Changesets 此时已暂存新版本和 changelog，在同一次提交中补上锁文件。
    execFileSync("bun", ["install", "--lockfile-only", "--ignore-scripts"], { stdio: "inherit" });
    execFileSync("git", ["add", "--", "bun.lock"], { stdio: "inherit" });

    const versions = releases.filter(({ type }) => type !== "none").map((release) => `${release.name}@${release.newVersion}`);
    return `chore(release): 更新包版本\n\n${versions.join("\n")}`.trimEnd();
  }
};
