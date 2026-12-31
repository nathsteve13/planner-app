import Svg, { Path } from 'react-native-svg';

/** The check mark in a 24 by 24 square. The finish animation draws the same line. */
export const CHECK_PATH = 'M5 12.5l4.5 4.5L19 7.5';
export const CHECK_LENGTH = 21;

/** A 7 by 7 block with round corners, like the blocks of the city. */
const block = (x: number, y: number) =>
  `M${x + 1.5} ${y}h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z`;

/** Line icons from design/source/figs.js. */
const paths = {
  today: block(4, 13) + block(13, 13) + block(8.5, 4),
  milestones: 'M4 20V10l6-3v13M10 20V4l10 4v12M3 20h18M14 11h2M14 15h2',
  evaluate: 'M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6M9 13h3',
  gym: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  plus: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  go: 'M9 5l7 7-7 7',
  menu: 'M5 7h14M5 12h14M5 17h14',
  check: CHECK_PATH,
  fire: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3 2-4 .5 2 1.5 2.5 2.5 2.5C10 9 10.5 6 12 3z',
};

export type IconName = keyof typeof paths;

const THICK: Partial<Record<IconName, number>> = { plus: 2.6, check: 3.4 };

export const Icon = ({ name, colour, size = 24 }: { name: IconName; colour: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d={paths[name]}
      fill="none"
      stroke={colour}
      strokeWidth={THICK[name] ?? 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
