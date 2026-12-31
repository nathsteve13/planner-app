import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { FULL } from '../core/percent';
import { moodDay } from '../core/mood';
import { isDone, type Task } from '../core/plan';
import type { Data } from '../data/store';
import { CHECK_PATH } from '../ui/icons';
import { shortDay, words } from '../ui/words';
import { drawSkyline, HEADER, skylineOf, towerTop, towerWidth } from './skyline';

// The widget is a picture that Android shows, so it has no hooks and no animations.

/** The names in app.config.ts. Both show the same, but each starts with its own size. */
export const WIDGETS = ['PlannerWide', 'PlannerTall'] as const;

export const FINISH = 'FINISH';
export const GYM_LINK = 'planner://gym';
export const resultLink = (taskId: number) => `planner://result/${taskId}`;

const WHITE = '#FFFFFF';
const RED = '#E01F38';
const ROW = 36;

interface Props {
  data: Data;
  width: number;
  height: number;
}

export function PlannerWidget({ data: { plan, day, gym, mood }, width, height }: Props) {
  const tasks = moodDay(plan, day, mood).now;
  const finished = tasks.filter((it) => plan.doneRow(it, day)).length;
  const done = tasks.length === 0 ? 0 : Math.round((finished / tasks.length) * FULL);
  const { tall, top, right, bottom } = skylineOf(width, height);
  const room = Math.max(1, Math.floor((height - top - HEADER - bottom) / ROW));
  // When not everything fits, the open tasks come first, so the next one is always there.
  const shown = tasks.length <= room ? tasks : [...tasks].sort((a, b) => +!!plan.doneRow(a, day) - +!!plan.doneRow(b, day));
  const percent = `${Math.round(done / 1000)}%`;
  return (
    <OverlapWidget
      style={{ width: 'match_parent', height: 'match_parent' }}
      clickAction="OPEN_APP"
      accessibilityLabel={words.widgetLabel(finished, tasks.length)}
    >
      <SvgWidget svg={drawSkyline(width, height, done)} style={{ width, height }} />
      {!tall && (
        <FlexWidget style={{ width, height, flexDirection: 'row', justifyContent: 'flex-end' }}>
          <FlexWidget style={{ width: towerWidth(width), paddingTop: towerTop(top) + 38, paddingLeft: 8, alignItems: 'center' }}>
            <TextWidget text={percent} maxLines={1} allowFontScaling={false} style={{ color: WHITE, fontSize: 17, fontFamily: 'Unbounded-SemiBold' }} />
          </FlexWidget>
        </FlexWidget>
      )}
      <FlexWidget style={{ width, height, paddingTop: top, paddingLeft: 14, paddingRight: right, paddingBottom: bottom }}>
        <FlexWidget style={{ width: 'match_parent', height: HEADER, paddingTop: 3, flexDirection: 'row', alignItems: 'center' }}>
          <TextWidget
            text={tall ? percent : shortDay(day)}
            maxLines={1}
            allowFontScaling={false}
            style={{ color: WHITE, fontSize: 13, fontFamily: 'Unbounded-SemiBold' }}
          />
          <FlexWidget style={{ flex: 1 }} />
          <SvgWidget svg={FLAME} style={{ width: 13, height: 15, marginRight: 4 }} />
          <TextWidget
            text={String(plan.streak(day))}
            allowFontScaling={false}
            style={{ color: WHITE, fontSize: 14, fontFamily: 'Figtree-Bold' }}
          />
        </FlexWidget>
        <FlexWidget style={{ width: 'match_parent', flex: 1, justifyContent: 'space-evenly' }}>
          {tasks.length === 0 ? (
            <TextWidget text={words.widgetEmpty} maxLines={3} style={{ color: WHITE, fontSize: 15, fontFamily: 'Figtree-SemiBold' }} />
          ) : (
            shown.slice(0, room).map((it) => <Row key={it.id} task={it} isGym={it.id === gym?.habit.id} done={!!plan.doneRow(it, day)} />)
          )}
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}

function Row({ task, isGym, done }: { task: Task; isGym: boolean; done: boolean }) {
  // A task with a standard needs a number, and the gym needs sets. A widget has no keyboard for them.
  const click = done
    ? { clickAction: 'OPEN_APP' }
    : isGym
      ? { clickAction: 'OPEN_URI', clickActionData: { uri: GYM_LINK } }
      : task.standard !== null && !isDone(task)
      ? { clickAction: 'OPEN_URI', clickActionData: { uri: resultLink(task.id) } }
      : { clickAction: FINISH, clickActionData: { taskId: task.id } };
  return (
    <FlexWidget
      {...click}
      accessibilityLabel={done ? words.widgetDone(task.title) : words.finishNamed(task.title)}
      style={{ width: 'match_parent', height: ROW, flexDirection: 'row', alignItems: 'center' }}
    >
      <SvgWidget svg={done ? CHECKED : EMPTY} style={{ width: 24, height: 24, marginRight: 10 }} />
      <FlexWidget style={{ flex: 1 }}>
        <TextWidget
          text={task.title}
          maxLines={1}
          truncate="END"
          style={{ color: done ? '#C9D0E8' : WHITE, fontSize: 15, fontFamily: 'Figtree-SemiBold' }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

const icon = (width: number, height: number, content: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${content}</svg>`;

const EMPTY = icon(24, 24, '<rect x="1.3" y="1.3" width="21.4" height="21.4" rx="7" fill="#000000" fill-opacity="0.3" stroke="#FFFFFF" stroke-width="2.6"/>');
const CHECKED = icon(
  24,
  24,
  `<rect width="24" height="24" rx="8" fill="${RED}"/><path d="${CHECK_PATH}" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
);
const FLAME = icon(
  15,
  17,
  '<path d="M8 1C9 4 13 6 13 10.5A5.5 5.5 0 0 1 2 10.5C2 8 3.5 6.5 4.5 5C5 6.5 5.5 7 6.3 7.3C7 5 6.8 3 8 1Z" fill="#FFB63D"/>',
);
