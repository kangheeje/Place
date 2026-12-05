import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Text, type StyleProp, type TextStyle } from 'react-native';
import { REVEAL_MS, TYPE_MS, countAt, eased, typedCount } from './motion';

function reduceMotionNow(): boolean | null {
  if (Platform.OS === 'web' && typeof matchMedia === 'function') {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return null;
}

// shortcut: native reduce-motion is async, so the first frame is the final text and then plays if motion is allowed.
function useAllowMotion(): boolean {
  const [allow, setAllow] = useState(() => reduceMotionNow() === false);
  useEffect(() => {
    let stop = false;
    const apply = (reduce: boolean) => {
      if (!stop) setAllow(!reduce);
    };
    void AccessibilityInfo.isReduceMotionEnabled().then(apply);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', apply);
    return () => {
      stop = true;
      sub.remove();
    };
  }, []);
  return allow;
}

function useElapsed(allow: boolean, duration: number) {
  const [elapsed, setElapsed] = useState(() => (reduceMotionNow() === false ? 0 : duration));
  useEffect(() => {
    if (!allow) {
      setElapsed(duration);
      return;
    }
    setElapsed(0);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const next = now - start;
      setElapsed(next);
      if (next < duration) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [allow, duration]);
  return allow ? elapsed : duration;
}

export function BlurReveal({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const allow = useAllowMotion();
  const elapsed = useElapsed(allow, REVEAL_MS);
  const progress = eased(elapsed, REVEAL_MS);
  const blur = (1 - progress) * 8;
  const filter = Platform.OS === 'web' ? `blur(${blur.toFixed(2)}px)` : [{ blur }];
  return <Text style={[style, { opacity: 0.45 + progress * 0.55, filter }]}>{children}</Text>;
}

export function Typewriter({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const allow = useAllowMotion();
  const elapsed = useElapsed(allow, text.length * TYPE_MS);
  const count = allow ? typedCount(text.length, elapsed) : text.length;
  return (
    <Text style={style} accessibilityLabel={text}>
      {text.slice(0, count)}
      <Text style={styles.hold}>{text.slice(count)}</Text>
    </Text>
  );
}

export function Count({ value }: { value: number }) {
  const allow = useAllowMotion();
  const elapsed = useElapsed(allow, REVEAL_MS);
  const shown = allow ? countAt(value, elapsed) : value;
  return <Text accessibilityLabel={String(value)}>{shown}</Text>;
}

const styles = { hold: { opacity: 0 } };
