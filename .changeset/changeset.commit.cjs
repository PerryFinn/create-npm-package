module.exports = {
  getAddMessage(changeset) {
    return `docs(changeset): 添加变更集\n\n${changeset.summary}`;
  },
  getVersionMessage({ releases }) {
    const versions = releases.filter(({ type }) => type !== "none").map((release) => `${release.name}@${release.newVersion}`);
    return `chore(release): 更新包版本\n\n${versions.join("\n")}`.trimEnd();
  }
};
