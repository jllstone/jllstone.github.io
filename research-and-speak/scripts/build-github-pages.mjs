#!/usr/bin/env node
/**
 * Build a static export for GitHub Pages.
 * Route handlers under app/api cannot be statically exported, so they are
 * temporarily moved aside for this build only.
 */
import { spawnSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const root = resolve(import.meta.dirname, "..")
const apiDir = join(root, "app", "api")
const outDir = join(root, "out")
const stashParent = mkdtempSync(join(tmpdir(), "rs-api-"))
const stashApi = join(stashParent, "api")
const pagesTarget =
  process.env.GITHUB_PAGES_TARGET ||
  resolve(root, "../jllstone.github.io/research-and-speak")

function run(command, args, env = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: "inherit",
  })
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed`)
  }
}

let moved = false
try {
  if (!existsSync(apiDir)) {
    throw new Error("app/api missing — nothing to stash")
  }
  renameSync(apiDir, stashApi)
  moved = true

  rmSync(outDir, { recursive: true, force: true })
  run("npx", ["next", "build"], { GITHUB_PAGES: "1" })

  if (!existsSync(outDir)) {
    throw new Error("next build did not produce out/")
  }

  // Ensure Pages does not run Jekyll on the export.
  writeFileSync(join(outDir, ".nojekyll"), "")

  mkdirSync(pagesTarget, { recursive: true })
  // Replace destination contents with the fresh export.
  for (const name of ["index.html", "404.html", ".nojekyll"]) {
    // cleaned by rm of target children below
  }
  rmSync(pagesTarget, { recursive: true, force: true })
  mkdirSync(resolve(pagesTarget, ".."), { recursive: true })
  cpSync(outDir, pagesTarget, { recursive: true })

  console.log(`GitHub Pages export copied to ${pagesTarget}`)
} finally {
  if (moved && existsSync(stashApi)) {
    if (existsSync(apiDir)) {
      rmSync(apiDir, { recursive: true, force: true })
    }
    renameSync(stashApi, apiDir)
  }
  rmSync(stashParent, { recursive: true, force: true })
}
