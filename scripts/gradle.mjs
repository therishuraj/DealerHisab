// Runs the Gradle wrapper in android/ on Windows, Mac and Linux: node scripts/gradle.mjs bundleRelease
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const win = process.platform === "win32"
const r = spawnSync(win ? ".\\gradlew.bat" : "./gradlew", process.argv.slice(2), {
  cwd: fileURLToPath(new URL("../android/", import.meta.url)), stdio: "inherit", shell: win,
})
if (r.error) console.error(r.error.message)
process.exit(r.status ?? 1)
