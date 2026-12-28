import { registerWidgetTaskHandler, requestPinWidget, requestWidgetUpdate, type WidgetTaskHandlerProps } from 'react-native-android-widget';
import type { Store } from '../data/store';
import { FINISH, PlannerWidget, WIDGETS } from './planner-widget';

/** Android starts the app without a screen for each tap on the widget, so this also works when the app is closed. */
export const widgetHandler =
  (store: Store) =>
  async ({ widgetAction, widgetInfo, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) => {
    if (widgetAction === 'WIDGET_DELETED') return;
    store.lookAtClock();
    if (widgetAction === 'WIDGET_CLICK' && clickAction === FINISH) store.finish(Number(clickActionData?.taskId));
    renderWidget(<PlannerWidget data={store.data} width={widgetInfo.width} height={widgetInfo.height} />);
  };

/** Keeps every widget on the home screen the same as the app. */
export function connectWidgets(store: Store) {
  registerWidgetTaskHandler(widgetHandler(store));
  store.subscribe(() => {
    for (const widgetName of WIDGETS) {
      void requestWidgetUpdate({
        widgetName,
        renderWidget: ({ width, height }) => <PlannerWidget data={store.data} width={width} height={height} />,
      });
    }
  });
}

/** Android asks the user where to put it. False means that this home screen cannot do that. */
export const addWidget = async (name: (typeof WIDGETS)[number]): Promise<boolean> => requestPinWidget({ widgetName: name });
