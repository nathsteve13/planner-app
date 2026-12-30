import { MUSCLES } from '../../core/exercises';
import { bodyMesh, groupAt, GROUPS } from './body';

const size = { width: 400, height: 400 };
const at = (x: number, y: number, yaw = 0) => {
  const group = groupAt(x, y, { ...size, yaw });
  return group === 0 ? null : MUSCLES[group - 1];
};

test('the body has every muscle, and each triangle has real corners', () => {
  const { place, group, corners } = bodyMesh();
  expect(new Set(group).size).toBe(GROUPS);
  expect(corners.reduce((most, it) => Math.max(most, it), 0)).toBeLessThan(place.length / 3);
});

test('a tap finds the muscle that is in front', () => {
  expect(at(185, 92)).toBe('chest');
  expect(at(200, 165)).toBe('abs');
  expect(at(180, 250)).toBe('quads');
  expect(at(185, 210, Math.PI)).toBe('glutes');
  expect(at(5, 5)).toBeNull();
});
