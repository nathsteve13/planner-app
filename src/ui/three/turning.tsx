import { GLView } from 'expo-gl';
import { type Ref, useEffect, useImperativeHandle, useState } from 'react';
import { AppState, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { GL, Model3D, View3D } from './program';
import { soft } from './program';

export interface TurningHandle {
  draw: () => void;
  /** Calls [step] with 0 to 1 for some milliseconds. False when a touch or a newer animation stopped it. */
  play: (ms: number, step: (part: number) => void) => Promise<boolean>;
  turnTo: (yaw: number, ms?: number) => Promise<boolean>;
  yaw: () => number;
}

interface Props {
  ref?: Ref<TurningHandle>;
  model: Model3D;
  label: string;
  /** The angle at the start. */
  yaw?: number;
  /** Which way a drag to the right turns it, and how fast. */
  speed?: number;
  /** 3D works, and the first picture is there. */
  onReady?: () => void;
  onTurn?: (yaw: number) => void;
  /** Also stops every animation. */
  onTouch?: () => void;
  onTap?: (x: number, y: number, view: View3D) => void;
  /** This phone cannot show it. */
  onFail: () => void;
}

/** A 3D picture that the user can turn with a finger. A drag up or down still scrolls the page. */
export function Turning({ ref, model, label, yaw = 0, speed = 0.012, onReady, onTurn, onTouch, onTap, onFail }: Props) {
  const still = useReducedMotion();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [stage] = useState(() => new Stage(yaw, speed));
  useEffect(() => stage.update({ model, onTurn, onTouch, still }));
  useEffect(() => {
    stage.live(true);
    const app = AppState.addEventListener('change', (it) => it === 'active' && stage.request());
    return () => {
      stage.live(false);
      app.remove();
    };
  }, [stage]);
  useImperativeHandle(ref, () => stage, [stage]);

  const start = (gl: GL) => {
    try {
      stage.start(gl, model);
      onReady?.();
    } catch (e) {
      console.error(e);
      onFail();
    }
  };
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}
      {...stage.touch.panHandlers}
    >
      {/* The drawing starts with the right size, and a new size needs a new drawing. */}
      {size.width > 0 && <GLView key={`${size.width} ${size.height}`} style={StyleSheet.absoluteFill} pointerEvents="none" onContextCreate={start} />}
      <Pressable
        style={StyleSheet.absoluteFill}
        aria-label={label}
        role="img"
        onPress={({ nativeEvent: { locationX, locationY } }) => !stage.justTurned() && onTap?.(locationX, locationY, { yaw: stage.angle, ...size })}
      />
    </View>
  );
}

/** Keeps the angle, and draws only when something changed, so a picture that stands still uses no battery. */
class Stage implements TurningHandle {
  private model?: Model3D;
  private onTurn?: (yaw: number) => void;
  private onTouch?: () => void;
  private still = false;
  private alive = true;
  private gl?: GL;
  private waiting = false;
  private run = {};
  private speed = 0;

  private last = 0;
  private turnedAt = 0;
  readonly touch = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy),
    onShouldBlockNativeResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      this.last = 0;
      this.stop();
      this.onTouch?.();
    },
    onPanResponderMove: (_, { dx }) => {
      this.turn((dx - this.last) * this.dragSpeed);
      this.last = dx;
    },
    onPanResponderRelease: () => this.spin(),
    onPanResponderTerminate: () => this.spin(),
  });

  constructor(
    public angle: number,
    private readonly dragSpeed: number,
  ) {}

  yaw = () => this.angle;

  update({ model, onTurn, onTouch, still }: Pick<Props, 'model' | 'onTurn' | 'onTouch'> & { still: boolean }) {
    this.model = model;
    this.onTurn = onTurn;
    this.onTouch = onTouch;
    this.still = still;
    this.request();
  }

  live(alive: boolean) {
    this.alive = alive;
  }

  start(gl: GL, model: Model3D) {
    this.gl = gl;
    this.model = model;
    model.start(gl);
    this.draw();
  }

  draw = () => {
    const { gl, model } = this;
    if (!gl || !model || !this.alive) return;
    model.draw(gl, { yaw: this.angle, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight });
    gl.endFrameEXP();
  };

  request = () => {
    if (this.waiting) return;
    this.waiting = true;
    requestAnimationFrame(() => {
      this.waiting = false;
      this.draw();
    });
  };

  stop() {
    this.run = {};
    this.speed = 0;
  }

  turn(by: number) {
    this.speed = by;
    this.angle += by;
    this.onTurn?.(this.angle);
    this.request();
  }

  /** The end of a drag is not a tap. */
  justTurned = () => Date.now() - this.turnedAt < 200;

  /** It turns a little further after the finger is gone. */
  spin() {
    this.turnedAt = Date.now();
    if (this.still) return;
    const run = (this.run = {});
    const step = () => {
      if (this.run !== run || !this.alive || Math.abs(this.speed) < 0.002) return;
      this.turn(this.speed * 0.94);
      requestAnimationFrame(step);
    };
    step();
  }

  play = (ms: number, step: (part: number) => void) =>
    new Promise<boolean>((done) => {
      const run = (this.run = {});
      const began = Date.now();
      const next = () => {
        if (this.run !== run || !this.alive) return done(false);
        const part = this.still ? 1 : Math.min(1, (Date.now() - began) / ms);
        step(part);
        this.draw();
        if (part < 1) requestAnimationFrame(next);
        else done(true);
      };
      requestAnimationFrame(next);
    });

  turnTo = (yaw: number, ms = 650) => {
    const from = this.angle;
    return this.play(ms, (part) => {
      this.angle = from + (yaw - from) * soft(part);
      this.onTurn?.(this.angle);
    });
  };
}
