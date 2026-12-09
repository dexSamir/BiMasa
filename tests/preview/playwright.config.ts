import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'v1.e2e.ts',workers:1,timeout:45_000,use:{baseURL:'http://127.0.0.1:43210',browserName:'chromium',screenshot:'only-on-failure',trace:'retain-on-failure'},reporter:'list'});
