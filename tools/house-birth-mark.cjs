// The first Node preload runs before the command's code. Failure to mark prevents that code from running.
const { closeSync, writeSync } = require('node:fs');
writeSync(3, '1');
closeSync(3);
if (process.env.LARES_BIRTH_NODE_OPTIONS === undefined) delete process.env.NODE_OPTIONS;
else process.env.NODE_OPTIONS = process.env.LARES_BIRTH_NODE_OPTIONS;
delete process.env.LARES_BIRTH_NODE_OPTIONS;
