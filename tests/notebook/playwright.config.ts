import {defineConfig} from '@playwright/test'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

export default defineConfig({
  testDir:'.', testMatch:['notebook.e2e.ts','screens.e2e.ts','presentation.e2e.ts'], workers:1, reporter:'list',
  outputDir:join(tmpdir(),'bimasa-notebook-checks'),
  use:{offline:true, timezoneId:'Asia/Baku', actionTimeout:4000},
})
