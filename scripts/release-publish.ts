import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { $ } from "bun";
import { checkPackageTarball } from "./check-package";

type PlannedRelease = { kind: "publish"; name: string; tarball: { path: string } } | { kind: "tag-only" };

await $`bun run build`;
const packDir = await mkdtemp(join(tmpdir(), "perryfinn-release-"));

try {
  await $`changeset pack --out-dir ${packDir}`;
  const { version, plan }: { version: number; plan: PlannedRelease[][] } = await Bun.file(
    join(packDir, "publish-plan.json")
  ).json();
  assert.equal(version, 1, "Unexpected Changesets packed plan version");

  for (const release of plan.flat()) {
    if (release.kind === "tag-only") {
      continue;
    }

    await checkPackageTarball(release.name, resolve(packDir, release.tarball.path));
  }

  await $`changeset publish --from-pack-dir ${packDir}`;
} finally {
  await rm(packDir, { force: true, recursive: true });
}
