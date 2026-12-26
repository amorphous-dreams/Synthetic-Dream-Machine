import base from "./vitest.e2e.config";
const c: any = base;
export default { ...c, cacheDir: "/tmp/claude-1000/s/394718765164/scratchpad/vc2", test: { ...c.test, globalSetup: [], include: ["tests/**/zz-*.test.ts"], maxWorkers: 1, minWorkers: 1, testTimeout: 400000, hookTimeout: 300000 } };
