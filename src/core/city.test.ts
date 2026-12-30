import { testDatabase } from '../../test/database';
import { EVENING, saveLanguageCourse, saveMilestones, saveTrip, TODAY } from '../../test/example';
import { Store } from '../data/store';
import { cityOf, landOf, projectsNow } from './city';
import { newProject } from './plan';

let store: Store;
beforeEach(() => (store = new Store(testDatabase(), () => EVENING)));

test('a building has as many blocks as the progress of its project', () => {
  const id = saveLanguageCourse(store);
  const building = () => landOf(store.data.plan, store.data.plan.project(id)!, 50_000).buildings[0];
  expect(building().blocks).toBe(0);
  store.finish(store.data.plan.tasks(id)[0].id, 8);
  const { width, depth, height, blocks, added, lights } = building();
  expect(blocks).toBe((width * depth * height) / 2);
  expect(added).toBe(blocks);
  expect(lights).toBe(false);
  store.confirm(store.data.plan.project(id)!);
  expect(building()).toMatchObject({ blocks: width * depth * height, lights: true });
});

test('each milestone is a district, and no two stand on the same land', () => {
  saveLanguageCourse(store);
  saveTrip(store);
  saveMilestones(store);
  for (let i = 0; i < 6; i++) store.saveProject(newProject({ name: `More ${i}`, start: TODAY, end: TODAY, finishedWhen: 'x' }));
  const { plan } = store.data;
  const city = cityOf(plan);
  expect(city.flatMap((it) => it.buildings)).toHaveLength(plan.projects.length);
  for (const a of city) {
    for (const b of city) {
      if (a !== b) expect(a.x + a.size <= b.x || b.x + b.size <= a.x || a.z + a.size <= b.z || b.z + b.size <= a.z).toBe(true);
    }
  }
});

test('Today shows the milestone of today, or every project', () => {
  saveLanguageCourse(store);
  saveTrip(store);
  expect(projectsNow(store.data.plan, TODAY)).toHaveLength(2);
  saveMilestones(store);
  const now = projectsNow(store.data.plan, TODAY);
  expect(now.length).toBeGreaterThan(0);
  expect(now.length).toBeLessThan(store.data.plan.projects.length);
  expect(projectsNow(store.data.plan, TODAY + 9999)).toHaveLength(store.data.plan.projects.length);
});
