import { useMemo, useRef, useState } from 'react';
import { Image, LayoutChangeEvent, PanResponder, View } from 'react-native';

export interface CropRect { originX: number; originY: number; width: number; height: number }

type Corner = 'tl' | 'tr' | 'bl' | 'br';
const MIN = 60;
const HANDLE = 36;

/**
 * Shows the image fitted in the available space with a draggable crop frame.
 * onChange reports the crop in image pixels.
 */
export function CropView({ uri, imgW, imgH, accent, onChange }: { uri: string; imgW: number; imgH: number; accent: string; onChange: (r: CropRect) => void }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const fit = useMemo(() => {
    if (!box.w || !imgW) return { w: 0, h: 0, x: 0, y: 0, k: 1 };
    const k = Math.min(box.w / imgW, box.h / imgH);
    const w = imgW * k, h = imgH * k;
    return { w, h, x: (box.w - w) / 2, y: (box.h - h) / 2, k };
  }, [box, imgW, imgH]);

  const [rect, setRect] = useState<{ l: number; t: number; r: number; b: number } | null>(null);
  const rectRef = useRef(rect);
  rectRef.current = rect;
  const start = useRef(rect);

  // In image pixels, kept inside the image so rounding can never ask the manipulator for an out-of-bounds crop.
  const report = (r: { l: number; t: number; r: number; b: number }) => {
    const x = Math.max(0, Math.floor(r.l / fit.k)), y = Math.max(0, Math.floor(r.t / fit.k));
    onChange({ originX: x, originY: y, width: Math.min(imgW - x, Math.round((r.r - r.l) / fit.k)), height: Math.min(imgH - y, Math.round((r.b - r.t) / fit.k)) });
  };

  const responders = useMemo(() => {
    const make = (corner: Corner) =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        // Before the first drag there is no stored frame: start from the full image.
        onPanResponderGrant: () => { start.current = rectRef.current ?? { l: 0, t: 0, r: fit.w, b: fit.h }; },
        onPanResponderMove: (_e, g) => {
          const s = start.current; if (!s) return;
          const n = { ...s };
          if (corner === 'tl' || corner === 'bl') n.l = Math.min(Math.max(0, s.l + g.dx), s.r - MIN);
          if (corner === 'tr' || corner === 'br') n.r = Math.max(Math.min(fit.w, s.r + g.dx), s.l + MIN);
          if (corner === 'tl' || corner === 'tr') n.t = Math.min(Math.max(0, s.t + g.dy), s.b - MIN);
          if (corner === 'bl' || corner === 'br') n.b = Math.max(Math.min(fit.h, s.b + g.dy), s.t + MIN);
          setRect(n);
        },
        onPanResponderRelease: () => rectRef.current && report(rectRef.current),
      });
    return { tl: make('tl'), tr: make('tr'), bl: make('bl'), br: make('br') };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
    setRect(null);
  };

  const r = rect ?? (fit.w ? { l: 0, t: 0, r: fit.w, b: fit.h } : null);

  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
      {fit.w > 0 && (
        <View style={{ position: 'absolute', left: fit.x, top: fit.y, width: fit.w, height: fit.h }}>
          <Image source={{ uri }} style={{ width: fit.w, height: fit.h }} />
          {r && (
            <>
              {/* Dimmed area outside the frame */}
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, height: r.t, backgroundColor: 'rgba(0,0,0,0.55)' }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: r.b, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: r.t, width: r.l, height: r.b - r.t, backgroundColor: 'rgba(0,0,0,0.55)' }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: r.r, top: r.t, right: 0, height: r.b - r.t, backgroundColor: 'rgba(0,0,0,0.55)' }} />
              <View pointerEvents="none" style={{ position: 'absolute', left: r.l, top: r.t, width: r.r - r.l, height: r.b - r.t, borderWidth: 2, borderColor: accent }} />
              {(['tl', 'tr', 'bl', 'br'] as Corner[]).map((k) => (
                <View key={k} {...responders[k].panHandlers}
                  style={{ position: 'absolute', width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: accent, borderWidth: 3, borderColor: '#fff',
                    left: (k[1] === 'l' ? r.l : r.r) - HANDLE / 2, top: (k[0] === 't' ? r.t : r.b) - HANDLE / 2 }} />
              ))}
            </>
          )}
        </View>
      )}
    </View>
  );
}
