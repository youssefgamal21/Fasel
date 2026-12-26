import assert from 'node:assert/strict';
import RoomState, { MODES } from '../src/room-state.js';

const expected = ['maze', 'duel', 'ctf', 'imposter', 'invigilator'];
assert.deepEqual(Object.keys(MODES).sort(), expected.slice().sort(), 'all five game modes must be registered');

for (const key of expected) {
  const room = new RoomState('TEST');
  const a = room.join({ name: 'Player A' });
  const b = room.join({ name: 'Player B' });
  room.round = [a, b];
  const mode = MODES[key];
  const world = mode.setup(room);

  assert.ok(world && Array.isArray(world.tiles), key + ': setup must create a world');
  assert.equal(world.cols, mode.cols, key + ': world width must match mode');
  assert.equal(world.rows, mode.rows, key + ': world height must match mode');

  mode.update(room, world, 1 / 60);
  const snapshot = mode.snapshot(room, world);
  assert.equal(snapshot.mode, key, key + ': snapshot must identify the mode');
  assert.ok(Array.isArray(snapshot.players), key + ': snapshot must include players');
  assert.equal(snapshot.players.length, 2, key + ': both players must be represented');
  assert.ok(Number.isFinite(snapshot.timeLeft), key + ': remaining time must be finite');

  console.log('PASS:', key, 'setup/update/snapshot');
}
