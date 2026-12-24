// Run: node tests/logic.test.mjs (Node strips TypeScript types)
import assert from 'node:assert';
import { gesture, START } from '../src/pose.ts';
import { canExportWith, offerPlans } from '../src/limits.ts';

const near = (a, b) => assert(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const A = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
assert.deepEqual(gesture(START, [{ x: 5, y: 5 }], [{ x: 15, y: 0 }]), { x: 10, y: -5, k: 1, r: 0 }); // one finger = drag only
near(gesture(START, A, [{ x: -50, y: 0 }, { x: 150, y: 0 }]).k, 2); // spread 2x
near(gesture(START, A, [{ x: 50, y: -50 }, { x: 50, y: 50 }]).r, Math.PI / 2); // quarter turn
assert.equal(gesture(START, A, [{ x: 0, y: 0 }, { x: 9000, y: 0 }]).k, 8); // clamped

assert.equal(canExportWith({ exports: 0, pro: false }), true); // free exports left
assert.equal(canExportWith({ exports: 3, pro: false }), false); // used up
assert.equal(canExportWith({ exports: 3, pro: true }), true); // subscription
assert.equal(canExportWith({ exports: 3, pro: false, pack: true }), true); // +20 HD pack without a plan (bug 22.12)
assert.equal(offerPlans({ pro: false }), true); // never offered yet
assert.equal(offerPlans({ pro: false, intro: true }), false); // offered once already
assert.equal(offerPlans({ pro: true }), false); // subscriber
assert.equal(offerPlans({ pro: false, pack: true }), false); // bought the +20 pack
console.log('ok');
