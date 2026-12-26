import assert from 'node:assert/strict';
import invigilator from '../src/modes/invigilator.js';

const players = [
  { id: 'p1', name: 'Player 1', input: { ax: 0, ay: 0, action: false } },
  { id: 'p2', name: 'Player 2', input: { ax: 0, ay: 0, action: false } },
  { id: 'p3', name: 'Player 3', input: { ax: 0, ay: 0, action: false } }
];
const room = {
  round: players,
  players,
  sendTo() {},
  award() {},
  emit() {}
};
const world = invigilator.setup(room);
const publicState = invigilator.snapshot(room, world);

assert.equal(Object.hasOwn(publicState, 'invId'), false, 'public state must not expose the invigilator id');
for (const player of publicState.players) {
  assert.equal(Object.hasOwn(player, 'role'), false, 'public state must not expose player roles');
}
assert.ok(players.some((p) => p.role === 'invigilator'), 'a private invigilator role must still be assigned server-side');
console.log('PASS: invigilator identity and roles are not exposed in public state.');
