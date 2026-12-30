import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, Rect } from 'react-native-svg';
import { landOf, type Plot } from '../core/city';
import type { Percent } from '../core/percent';
import type { Project } from '../core/plan';
import { useData, useDesk } from './desk';
import { useColours } from './theme';
import { City, type Times } from './three/city';
import { Turning, type TurningHandle } from './three/turning';

/** How long each movement takes. */
const TIMES: Record<keyof Times, number> = { grow: 1000, drop: 1150, lights: 1900, born: 2300 };

export interface CityProps {
  plots: readonly Plot[];
  label: string;
  /** Points of the screen above and below the city. */
  top: number;
  bottom: number;
  height: number;
  yaw?: number;
  /** Also shows how high a building will be before its first block. */
  outline?: boolean;
  /** What moves at the start. */
  shows?: keyof Times;
  wait?: number;
  /** A tap opens a project. Without this, the picture only turns. */
  tap?: boolean;
}

/** The city in 3D. It turns with a finger. A phone without 3D shows only the sky, because every number is also in the text. */
export function CityPicture({ plots, label, top, bottom, height, yaw = -0.62, outline = false, shows = 'grow', wait = 0, tap = false }: CityProps) {
  const { mood } = useData();
  const { navigator } = useDesk();
  const { isDark } = useColours();
  const still = useReducedMotion();
  const stage = useRef<TurningHandle>(null);
  const [fails, setFails] = useState(false);
  const [city] = useState(() => new City(still ? null : shows));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    city.show(plots, { dark: isDark, mood }, { height, top, bottom }, outline);
  });
  useEffect(() => {
    if (!ready || still) return;
    const timer = setTimeout(() => void stage.current?.play(TIMES[shows], (part) => city.move(shows, part)), wait);
    return () => clearTimeout(timer);
    // It moves once, when the picture is there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  if (fails) return null;
  return (
    <Turning
      ref={stage}
      model={city}
      label={label}
      yaw={yaw}
      speed={-0.011}
      onReady={() => setReady(true)}
      onTouch={() => city.move(shows, 1)}
      onTap={(x, y, view) => {
        const id = tap ? city.projectAt(x, y, view) : null;
        if (id !== null) navigator.go({ screen: 'project', id });
      }}
      onFail={() => setFails(true)}
    />
  );
}

/** Sun, clouds and stars behind the city. */
export function SkyThings({ top }: { top: number }) {
  const { mood } = useData();
  const { isDark } = useColours();
  const [width, setWidth] = useState(0);
  const cloud = isDark ? 0.07 : mood === 0 ? 0.22 : 0.62;
  const clouds = [[width * 0.06, top + 34, 1], [width * 0.7, top + 66, 0.8], [width * 0.36, top + 6, 0.6]];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width="100%" height="100%">
          {isDark &&
            Array.from({ length: 26 }, (_, i) => (
              <Rect key={i} x={(i * 97) % (width + 7)} y={(i * i * 31 + i * 53) % 210} width={1.6} height={1.6} fill="#FFFFFF" opacity={0.25 + (i % 4) * 0.15} />
            ))}
          <Circle cx={width * 0.8} cy={top * 0.72 + 34} r={mood === 2 ? 30 : 21} fill={isDark || mood === 0 ? '#F6E9D2' : mood === 2 ? '#FFF3C4' : '#FFF7D6'} />
          {clouds.map(([x, y, k]) => [
            <Rect key={`${k} low`} x={x} y={y} width={70 * k} height={15 * k} rx={8 * k} fill="#FFFFFF" opacity={cloud} />,
            <Rect key={`${k} high`} x={x + 16 * k} y={y - 11 * k} width={34 * k} height={24 * k} rx={12 * k} fill="#FFFFFF" opacity={cloud} />,
          ])}
        </Svg>
      )}
    </View>
  );
}

const SHEET_HEIGHT = 230;

/** One building on a sheet: new blocks fall on it, or its lights go on. */
export function BuildingPicture({ project, added = 0, shows, label }: { project: Project; added?: Percent; shows: 'drop' | 'lights'; label: string }) {
  const { plan, mood } = useData();
  const { skies } = useColours();
  const plots = useMemo(() => [landOf(plan, project, added)], [plan, project, added]);
  return (
    <View style={[styles.building, { backgroundImage: skies[mood] }]}>
      <SkyThings top={14} />
      <CityPicture plots={plots} label={label} top={14} bottom={10} height={SHEET_HEIGHT} yaw={-0.5} shows={shows} wait={200} />
    </View>
  );
}

const styles = StyleSheet.create({ building: { height: SHEET_HEIGHT, marginHorizontal: -18, marginBottom: 16, overflow: 'hidden' } });
