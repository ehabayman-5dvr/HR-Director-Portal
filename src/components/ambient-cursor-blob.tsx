'use client';

import * as React from 'react';

const LERP_FACTOR = 0.12;
const IDLE_THRESHOLD_PX = 0.5;

export function AmbientCursorBlob() {
  const blobRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const blob = blobRef.current;
    if (!blob) return;

    const finePointerQuery = window.matchMedia('(pointer: fine)');
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!finePointerQuery.matches || reducedMotionQuery.matches) {
      return;
    }

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let currentX = targetX;
    let currentY = targetY;
    let hasInitializedPosition = false;
    let isVisible = false;
    let rafId: number | null = null;

    const applyTransform = (x: number, y: number) => {
      blob.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate3d(-50%, -50%, 0)`;
    };

    const tick = () => {
      const dx = targetX - currentX;
      const dy = targetY - currentY;

      if (Math.hypot(dx, dy) < IDLE_THRESHOLD_PX) {
        currentX = targetX;
        currentY = targetY;
        applyTransform(currentX, currentY);
        rafId = null;
        return;
      }

      currentX += dx * LERP_FACTOR;
      currentY += dy * LERP_FACTOR;
      applyTransform(currentX, currentY);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const setVisible = (visible: boolean) => {
      if (isVisible === visible) return;
      isVisible = visible;
      blob.style.opacity = visible ? '1' : '0';
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;

      targetX = event.clientX;
      targetY = event.clientY;

      if (!hasInitializedPosition) {
        hasInitializedPosition = true;
        currentX = targetX;
        currentY = targetY;
        applyTransform(currentX, currentY);
      }

      setVisible(true);
      startLoop();
    };

    const handleHide = () => {
      setVisible(false);
    };

    const handleMotionPreferenceChange = () => {
      if (reducedMotionQuery.matches) {
        setVisible(false);
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('blur', handleHide);
    document.documentElement.addEventListener('mouseleave', handleHide);
    reducedMotionQuery.addEventListener('change', handleMotionPreferenceChange);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('blur', handleHide);
      document.documentElement.removeEventListener('mouseleave', handleHide);
      reducedMotionQuery.removeEventListener('change', handleMotionPreferenceChange);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div ref={blobRef} className="ambient-cursor-blob" />
    </div>
  );
}
