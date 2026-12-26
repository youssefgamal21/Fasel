import assert from 'node:assert/strict';
import RoomState from '../src/room-state.js';

const room = new RoomState('UNIT');
const first = room.join({ name: 'Host 1' });
const second = room.join({ name: 'Player 2' });

assert.equal(room.isHost(first.id), true);
assert.equal(room.isHost(second.id), false);
room.setMode(second.id, 'duel');
assert.equal(room.modeChoice, 'party', 'non-host must not change the mode');
room.setMode(first.id, 'duel');
assert.equal(room.modeChoice, 'duel', 'host should be able to change the mode');
assert.equal(room.start(null), false, 'an unauthenticated caller must not start a match');
assert.equal(room.start(second.id), false, 'a non-host must not start a match');

room.leave(first.id);
assert.equal(room.isHost(second.id), true, 'host role should transfer to a connected player');
const third = room.join({ name: 'Player 3' });
assert.equal(room.start(second.id), true, 'new host should be able to start with enough players');
console.log('PASS: host-only controls, unauthenticated start denial, and host migration.');
