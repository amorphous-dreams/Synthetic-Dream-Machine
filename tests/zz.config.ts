import base from "./vitest.config";
const c: any = base; 
export default { ...c, cacheDir: "/tmp/claude-1000/s/394718765164/scratchpad/vc", test: { ...c.test, globalSetup: [], setupFiles: [], include: ["e2e/zz-*.test.ts"], exclude: ["**/node_modules/**"], maxWorkers: 1, minWorkers: 1, reporters: ["default"], outputFile: undefined, testTimeout: 900000, hookTimeout: 600000 } };
