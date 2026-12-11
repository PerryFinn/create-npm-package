import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { $ } from "bun";

type PackageManifest = { name: string; bin?: string | Record<string, string> };

const checkUtilsExports = `
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const name = process.argv[1];
const { add } = await import(name);
assert.equal(add(2, 3), 5);
assert.equal(createRequire(import.meta.url)(name).add(2, 3), 5);
`;

export async function checkPackageTarball(name: string, tarball: string, nodeBinDir?: string): Promise<void> {
  // 保留项目选定的 Node 版本，以便在仓库外的临时目录运行 npm 和包入口。
  const runtimeDir = nodeBinDir ?? dirname((await $`node -p process.execPath`.text()).trim());
  const env = { ...process.env, PATH: [runtimeDir, process.env.PATH].join(delimiter) };
  const consumerDir = await mkdtemp(join(tmpdir(), "perryfinn-consumer-"));

  try {
    await Bun.write(join(consumerDir, "package.json"), '{"private":true}\n');
    await $`npm install --engine-strict --ignore-scripts --no-audit --no-fund ${tarball}`.cwd(consumerDir).env(env);

    const { bin }: PackageManifest = await Bun.file(join(consumerDir, "node_modules", name, "package.json")).json();
    if (bin !== undefined) {
      const commands = typeof bin === "string" ? [name.slice(name.lastIndexOf("/") + 1)] : Object.keys(bin);
      assert(commands.length > 0, `${name} has no bin entries`);

      for (const command of commands) {
        const launcher = join(consumerDir, "node_modules", ".bin", command);
        const source = await Bun.file(launcher).text();
        assert.match(source, /^#!\/usr\/bin\/env node\r?\n/u, `${command} needs a Node shebang`);
        const ready = await $`${launcher}`.cwd(consumerDir).env(env).text();
        const help = await $`${launcher} --help`.cwd(consumerDir).env(env).text();
        assert(ready.trim(), `${command} did not print startup output`);
        assert.match(help, /^Usage:[ \t]+\S/mu, `${command} --help did not print a Usage line`);
      }
    } else {
      await $`node --input-type=module --eval ${checkUtilsExports} ${name}`.cwd(consumerDir).env(env);
      const packageDir = resolve(import.meta.dir, "../packages/utils");
      await $`bun run --cwd ${packageDir} attw ${tarball} --profile node16`;
    }

    const nodeVersion = (await $`node --version`.cwd(consumerDir).env(env).text()).trim();
    console.log(`${name} tarball passed on Node ${nodeVersion}`);
  } finally {
    await rm(consumerDir, { force: true, recursive: true });
  }
}

if (import.meta.main) {
  const { name, bin }: PackageManifest = await Bun.file("package.json").json();
  const packDir = await mkdtemp(join(tmpdir(), "perryfinn-pack-"));

  try {
    const [packed]: { filename: string }[] =
      await $`npm pack ${process.cwd()} --pack-destination ${packDir} --json`.json();
    assert(packed?.filename, `npm pack did not return a tarball for ${name}`);

    const tarball = join(packDir, packed.filename);
    await checkPackageTarball(name, tarball);
    const cliCompatNodeDir = process.env.CLI_COMPAT_NODE_DIR;
    if (bin !== undefined && cliCompatNodeDir) {
      await checkPackageTarball(name, tarball, cliCompatNodeDir);
    }
  } finally {
    await rm(packDir, { force: true, recursive: true });
  }
}
