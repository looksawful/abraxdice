'use client';

import { useEffect, useRef, type RefObject } from 'react';
import CubeOutline from './CubeOutline';

export default function ScrollProgress({ scrollerRef }: { scrollerRef: RefObject<HTMLDivElement | null> }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const cubeRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const track = trackRef.current, cube = cubeRef.current, scroller = scrollerRef.current;
    if (!track || !cube || !scroller) return;
    const media = matchMedia('(min-width: 64rem) and (min-height: 34rem) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      if (!media.matches) return;
      frame = requestAnimationFrame(() => {
        const range = scroller.scrollHeight - scroller.clientHeight;
        const progress = range > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / range)) : 0;
        const travel = Math.max(0, track.clientWidth - cube.clientWidth);
        cube.style.transform = `translateX(${progress * travel}px) rotate(${progress * 720}deg)`;
      });
    };
    const resize = new ResizeObserver(update);
    resize.observe(track);
    resize.observe(scroller);
    if (scroller.firstElementChild) resize.observe(scroller.firstElementChild);
    scroller.addEventListener('scroll', update, { passive: true });
    media.addEventListener('change', update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      scroller.removeEventListener('scroll', update);
      media.removeEventListener('change', update);
    };
  }, [scrollerRef]);

  return <div ref={trackRef} className="scroll-progress" aria-hidden="true">
    <CubeOutline ref={cubeRef} />
  </div>;
}
