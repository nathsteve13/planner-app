import { testDatabase } from '../../../test/database';
import { EVENING, saveLanguageCourse, saveTrip } from '../../../test/example';
import { districtOf } from '../../core/city';
import { Store } from '../../data/store';
import { City } from './city';

test('a tap finds the building of a project, at every angle', () => {
  const store = new Store(testDatabase(), () => EVENING);
  const id = saveLanguageCourse(store);
  saveTrip(store);
  const { plan } = store.data;
  const city = new City(null);
  city.show([districtOf(plan, plan.projects)], { dark: false, mood: 1 }, { height: 350, top: 100, bottom: 40 }, false);
  const seen = (yaw: number) => {
    const found = new Set<number | null>();
    for (let x = 0; x < 360; x += 6) for (let y = 0; y < 350; y += 6) found.add(city.projectAt(x, y, { yaw, width: 360, height: 350 }));
    return found;
  };
  for (const yaw of [-0.62, 0, 1.5, 3]) expect([...seen(yaw)]).toEqual(expect.arrayContaining([null, id, id + 1]));
  expect(city.projectAt(2, 2, { yaw: 0, width: 360, height: 350 })).toBeNull();
});
