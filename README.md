# perryfinn-monorepo

<!-- template-only -->
一个基于 Bun Workspaces 的 npm 多包模板仓库，包含可独立发布的 `utils`、`cli` 两个包。它用于演示 TypeScript 库包、CLI 包、Changesets 发布、GitHub Actions CI 和基础质量检查的组合方式。

## 从模板创建

在 GitHub 上点 **Use this template** 创建并克隆新仓库。确保 `origin` 指向新 GitHub 仓库，工作区干净，两个示例包仍使用模板原名。

从仓库根目录运行以下命令，把 `@acme` 换成自己的 npm 用户或组织 scope。

```bash
bun scripts/init-template.ts --scope @acme
```

例如，仓库 `acme/my-tool` 用 `@acme` 初始化后，库名为 `@acme/my-tool`，CLI 包名为 `@acme/my-tool-cli`，命令为 `my-tool`。脚本会更新包的元数据、文档和 CLI 示例，清理模板自带的发版历史。

如果只需要一个包，可以在初始化后删除 `packages/cli` 或 `packages/utils`，再执行下面的安装和检查命令。
<!-- /template-only -->

## 本地开发

在仓库根目录运行以下命令。

```bash
bun install
bun run ci
```

初始化后的首次安装会更新 `bun.lock`，请将它和初始化改动一起提交。

## 包结构

- `@perryfinn/utils`：工具函数模块
- `@perryfinn/cli`：命令行工具（`perryfinn`）

目录：

```text
.
├─ packages/
│  ├─ utils/
│  │  ├─ src/
│  │  ├─ tests/
│  │  └─ package.json
│  └─ cli/
│     ├─ src/
│     ├─ tests/
│     └─ package.json
├─ .changeset/
├─ .github/workflows/
├─ scripts/
├─ bunfig.toml
├─ package.json
└─ tsconfig.base.json
```

## 开发环境

- 开发、构建和发布使用 Node 26.13.1 LTS。CI 从 `.node-version` 读取，Volta 从根 `package.json` 读取。
- Bun `1.5.0`，CI 从根 `package.json` 的 `packageManager` 读取版本。
- 安装发布包时，`@perryfinn/cli` 支持 Node `^24.11.0 || >=26.0.0`，`@perryfinn/utils` 支持 Node `^26.13.1`。

<!-- template-only -->
## 运行模板示例

```bash
bun install --frozen-lockfile
bun run ci
```
<!-- /template-only -->

## 常用命令（根目录）

- `bun run lint`：检查仓库代码
- `bun run lint:fix`：自动修复仓库中的 lint 问题
- `bun run check:type`：检查根脚本、workspace 源码、测试和构建配置的类型
- `bun run test`：先用 Bun 运行 `scripts/` 下的测试，再用 Vitest 运行全部 workspace 的测试
- `bun run test:coverage`：运行与 `bun run test` 相同的测试，仅统计各 workspace 的覆盖率
- `bun run build`：在全部 workspace 打包
- `bun run check:exports`：用 npm 打包和安装 workspace，校验库包导出与 CLI 命令。单独校验前请先运行 `bun run build`。
- `bun run ci`：完整本地 CI（lint → check:type → test:coverage → build → check:exports）

包校验在独立临时目录安装 tarball。它用 Node 运行 `utils` 的 ESM 和 CJS 导出，并用 ATTW 检查类型声明。

CLI 校验要求 `perryfinn` 输出启动信息，`perryfinn --help` 的 `Usage` 行显示实际命令名。输入 `perryfinn --hepl` 时，CLI 应在标准错误流中指出错误参数 `--hepl`，并返回退出码 `1`。

GitHub CI 还用 Node 24.11.0 安装同一个 CLI tarball 并重复这些检查。本地也可以将 `CLI_COMPAT_NODE_DIR` 设为另一版本的 `node` 可执行文件所在目录，额外校验 CLI。指定的目录无效时，校验会失败。

按包执行示例：

```bash
bun run --filter @perryfinn/utils test
bun run --filter @perryfinn/cli test
```

## 发布流程（Changesets）

发布包包含 `dist`、`README.md` 和 `LICENSE.txt`。`bun run release:publish` 负责构建、打包、校验并将已校验的 tarball 发布到 npm 官方源。日常安装开发依赖使用仓库配置的镜像。

### 启用自动发布

新仓库推送到 `main` 时默认执行 CI，Changesets 的发布任务会跳过。准备好发布时，按以下顺序配置新仓库。

1. 确认 npm 包名归属和打包内容，并运行 `bun run ci`。
2. 在 GitHub 的 **Settings → Secrets and variables → Actions** 中添加有对应包发布权限的 `NPM_TOKEN` secret。在 **Settings → Actions → General** 中允许 Actions 创建 PR。
3. 在 **Settings → Secrets and variables → Actions → Variables** 添加 `NPM_RELEASE_REPOSITORY`，值为 GitHub 仓库全名 `owner/repo`。

<!-- template-only -->
原模板仓库通过 CI 验证模板示例，发布变量留空。原模板通过 `develop` 向 `main` 汇入变更，并要求至少一个有写权限的账号批准 PR。
<!-- /template-only -->

启用后，Changesets 会处理通过 CI 的最新 `main` 提交。有待处理的变更集时，它会创建或更新 release PR。变更集处理完后，它会发布 npm 上尚未存在且通过包校验的版本。

### 手动发布

1. 生成变更集

```bash
bunx changeset add
```

2. 更新版本、changelog 和 `bun.lock`，由 Changesets 一次提交

如果暂存区已有改动，命令会列出文件并停止。命令也会检查 `bun.lock`、各包的 `package.json` 和 `CHANGELOG.md`，以及 `.changeset/` 下的变更集。请先处理这些文件的未提交改动，包括未跟踪的文件。其他文件的未暂存改动可以保留。

```bash
bun run release:version
```

3. 发布所有需要发布的 workspace 包

```bash
bun run release:publish
```

### Release PR 处理约定

- Release PR 由 GitHub Actions 中的 Changesets workflow 自动创建，通常从 `changeset-release/main` 合入 `main`。
- 按当前仓库的分支保护规则完成评审。先把本次发布需要的提交合入 `main`，再让 Changesets 更新 release PR。合并 release PR 前，确认它包含这次发布需要的版本变更。

## 许可证

MIT © PerryFinn
