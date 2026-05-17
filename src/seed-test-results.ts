import { recordTestRun } from "./db.js";

const today = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

recordTestRun(".", "pass", 42, 0, 1823, "42 passing");
recordTestRun(".", "fail", 38, 4, 2104, "38 passing, 4 failing");
recordTestRun(".", "pass", 42, 0, 1756, "42 passing");
recordTestRun(".", "fail", 40, 2, 1991, "40 passing, 2 failing");
recordTestRun(".", "pass", 42, 0, 1680, "42 passing");

console.log(`Seeded test results for today (${today}) and yesterday (${yesterday}).`);
console.log(`Query with: db://test-results/${today}`);
