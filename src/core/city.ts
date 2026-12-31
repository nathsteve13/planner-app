import { FULL, type Percent } from './percent';
import type { Plan, Project } from './plan';

/** A finished project is one of these: width, depth and height in blocks. */
const SHAPES = [[4, 4, 7], [3, 4, 9], [5, 4, 5], [4, 3, 8], [3, 3, 11], [5, 3, 7]] as const;
/** The side of the piece of land for one building. */
const LAND = 8;
const GAP = 3;

export interface Building {
  readonly projectId: number;
  readonly colour: number;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  /** All blocks together, with the unfinished one as a part. */
  readonly blocks: number;
  /** What the last task added. */
  readonly added: number;
  /** The lights are on when the result is confirmed. */
  readonly lights: boolean;
  /** 0 to 1: a later building starts to grow a little after the one before it. */
  readonly turn: number;
}

/** Trees stand at x and z, with a size. */
export type Tree = readonly [x: number, z: number, size: number];

/** A square piece of land with streets, such as one milestone. */
export interface Plot {
  readonly x: number;
  readonly z: number;
  readonly size: number;
  readonly grid: number;
  readonly buildings: readonly Building[];
  readonly trees: readonly Tree[];
}

function buildingOf(plan: Plan, project: Project, x: number, z: number, turn = 0, added: Percent = 0): Building {
  const [width, depth, height] = SHAPES[project.id % SHAPES.length];
  const all = width * depth * height;
  return {
    projectId: project.id,
    colour: project.colour,
    x: x - width / 2,
    z: z - depth / 2,
    width,
    depth,
    height,
    blocks: (all * plan.progress(project.id)) / FULL,
    added: (all * added) / FULL,
    lights: project.confirmedOn !== null,
    turn,
  };
}

/** One project on its own. [added] is the progress that just came. */
export const landOf = (plan: Plan, project: Project, added: Percent = 0): Plot => ({
  x: 0,
  z: 0,
  size: 9,
  grid: 1,
  buildings: [buildingOf(plan, project, 4.5, 4.5, 0, added)],
  trees: [[1, 8, 1.6], [8.1, 1, 1.4], [8.1, 2.2, 1.1]],
});

/** The projects of one milestone, each on its own land, with trees where a project is missing. */
export function districtOf(plan: Plan, projects: readonly Project[], x = 0, z = 0): Plot {
  const grid = Math.max(2, Math.ceil(Math.sqrt(projects.length)));
  const middle = (index: number) => [x + ((index % grid) + 0.5) * LAND, z + (Math.floor(index / grid) + 0.5) * LAND] as const;
  const trees = Array.from({ length: grid * grid }, (_, i): Tree[] => {
    const [mx, mz] = middle(i);
    if (i < projects.length) return [[mx - 3, mz + 3, 1.5]];
    return [[mx - 1.5, mz - 1, 2], [mx + 1.2, mz + 0.5, 1.5], [mx - 0.5, mz + 2, 1.3], [mx + 2, mz - 2, 1.8]];
  });
  return {
    x,
    z,
    size: grid * LAND,
    grid,
    buildings: projects.map((it, i) => buildingOf(plan, it, ...middle(i), i / projects.length)),
    trees: trees.flat(),
  };
}

/** Every milestone as one district, and the projects without a milestone as the last one. */
export function cityOf(plan: Plan): Plot[] {
  const districts = [...plan.milestones.map((it) => plan.projectsIn(it.id)), plan.looseProjects()].filter((it) => it.length > 0);
  const side = Math.ceil(Math.sqrt(districts.length));
  const step = GAP + LAND * Math.max(2, ...districts.map((it) => Math.ceil(Math.sqrt(it.length))));
  return districts.map((it, i) => districtOf(plan, it, (i % side) * step, Math.floor(i / side) * step));
}

/** The projects that matter on [day]: those of the milestone of that day, or else every project. */
export function projectsNow(plan: Plan, day: number): readonly Project[] {
  const now = plan.milestones.filter((it) => it.start <= day && it.end >= day).map((it) => plan.projectsIn(it.id));
  return now.find((it) => it.length > 0) ?? plan.projects;
}
