// @ts-expect-error The library does not export this, and it is only needed for these pictures.
import { buildWidgetTree } from 'react-native-android-widget/lib/module/api/build-widget-tree';
import { newTask } from '../../src/core/plan';
import type { Store } from '../../src/data/store';
import { PlannerWidget } from '../../src/widget/planner-widget';
import { TODAY } from '../example';

// Shows the widget in a browser. The real one is drawn by Android, so small differences are normal.

interface Node {
  type: string;
  // The numbers and names that the library sends to Android.
  props: Record<string, any>;
  children?: Node[];
}

/** [link] is such as #widget,356,204,2 for the width, the height and the number of finished tasks. */
export function showWidget(root: HTMLElement, store: Store, link: string) {
  const [width, height, finished] = link.split(',').slice(1).map(Number);
  const project = store.data.plan.projects[0].id;
  store.saveTask(newTask({ projectId: project, title: 'Cook a new meal', pickedFor: TODAY }));
  const tasks = store.data.plan.today(TODAY);
  tasks.slice(0, finished).forEach((it) => store.finish(it.id, it.standard));
  const tree = buildWidgetTree(<PlannerWidget data={store.data} width={width} height={height} />) as Node;
  root.style.cssText = `width:${width}px;height:${height}px;position:relative`;
  root.append(draw(tree, 'VERTICAL'));
}

const size = (value: number | string | undefined) =>
  typeof value === 'number' ? `${value}px` : value === 'match_parent' ? '100%' : 'auto';

function draw({ type, props, children = [] }: Node, parent: string): HTMLElement {
  const it = document.createElement('div');
  const { style } = it;
  style.cssText = `box-sizing:border-box;display:flex;width:${size(props.width)};height:${size(props.height)}`;
  if (props.weight) style.cssText += `;flex:${props.weight} 1 0;min-width:0;min-height:0;${parent === 'HORIZONTAL' ? 'width:0' : 'height:0'}`;
  else style.flexShrink = '0';
  const { padding = {}, margin = {} } = props;
  for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) {
    style[`padding${side}`] = `${padding[side.toLowerCase()] ?? 0}px`;
    style[`margin${side}`] = `${margin[side.toLowerCase()] ?? 0}px`;
  }
  if (type === 'SvgWidget') {
    it.innerHTML = props.svgString;
    it.firstElementChild!.setAttribute('width', '100%');
  } else if (type === 'TextWidget') {
    it.textContent = props.text;
    style.cssText += `;display:block;color:${props.color};font:${props.fontSize}px/1.25 "${props.fontFamily}"`;
    if (props.maxLines === 1) style.cssText += ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  } else if (type === 'FrameLayoutWidget') {
    for (const child of children) it.append(draw(child, 'VERTICAL'));
    it.childNodes.forEach((child) => ((child as HTMLElement).style.position = 'absolute'));
  } else {
    const isRow = props.orientation === 'HORIZONTAL';
    const across = props.gravity & 7;
    const down = props.gravity & 112;
    const place = (value: number, middle: number, end: number) => (value === middle ? 'center' : value === end ? 'flex-end' : 'flex-start');
    style.flexDirection = isRow ? 'row' : 'column';
    style.justifyContent = isRow ? place(across, 1, 5) : place(down, 16, 80);
    style.alignItems = isRow ? place(down, 16, 80) : place(across, 1, 5);
    for (const child of children) it.append(draw(child, props.orientation));
  }
  return it;
}

