import {fileURLToPath} from 'node:url';
import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'*.e2e.ts',workers:1,timeout:45_000,expect:{timeout:8000},use:{baseURL:'http://127.0.0.1:43212',browserName:'chromium',trace:'retain-on-failure'},reporter:'list',webServer:{cwd:fileURLToPath(new URL('../..',import.meta.url)),command:'npx tsx tests/product-refinement/server.ts',url:'http://127.0.0.1:43212/api/presence',reuseExistingServer:true,timeout:30_000}});
