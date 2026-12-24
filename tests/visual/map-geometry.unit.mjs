import assert from 'node:assert/strict';
import test from 'node:test';
import { trackPath } from '../../static/js/map-geometry.mjs';

const a = { id: 'a', position: [0, 0] };
const b = { id: 'b', position: [48, 24] };
const roundCoordinates = path => path.replace(/-?\d+\.\d+/g, value => Number(value).toFixed(3));

test('requires two stations for a track', () => {
  assert.equal(trackPath([]), '');
  assert.equal(trackPath([a]), '');
});

test('uses a straight segment for aligned stations', () => {
  assert.equal(trackPath([a, { position: [12, 0] }]), 'M0,0L12,0');
  assert.equal(trackPath([a, { position: [0, 12] }]), 'M0,0L0,12');
});

test('skips a tiny diagonal between nearly aligned stations', () => {
  assert.equal(trackPath([a, { position: [12, 1.5] }]), 'M0,0L12,1.5');
});

test('rounds the corner between the horizontal approach and the diagonal', () => {
  assert.equal(roundCoordinates(trackPath([a, b])), 'M0,0L12,0Q24,0 35.314,11.314L48,24');
});

test('can leave the station diagonally and turns toward the next stop', () => {
  assert.equal(roundCoordinates(trackPath([a, b], ['a'])), 'M0,0L12.686,12.686Q24,24 36,24L48,24');
});

test('limits corner rounding to half the length of short segments', () => {
  assert.equal(
    trackPath([a, { position: [8, 0] }, { position: [8, -8] }]),
    'M0,0L4,0Q8,0 8,-4L8,-8'
  );
});
