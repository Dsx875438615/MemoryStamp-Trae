// Cross-platform replacement for "TZ=... vitest run && TZ=... vitest run".
// The previous syntax failed on Windows cmd.exe even though npm scripts work in bash.
import { spawnSync } from 'node:child_process'

const zones = ['Asia/Shanghai', 'America/Los_Angeles']
const vitest = 'node_modules/vitest/vitest.mjs'

for (const TZ of zones) {
  console.log(`\n--- vitest with TZ=${TZ} ---`)
  const result = spawnSync(process.execPath, [vitest, 'run'], {
    stdio: 'inherit',
    env: { ...process.env, TZ },
  })
  if (result.error) {
    console.error(result.error.message)
    process.exit(1)
  }
  if (result.status !== 0) process.exit(result.status ?? 1)
}
