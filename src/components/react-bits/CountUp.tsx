// Adapted from David Haz, React Bits CountUp (TS + Tailwind), count mode.
// See REACT-BITS-LICENSE.txt. No rolling columns or hover replay.
import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

export function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const node = ref.current;
    if (!node || reduced || !to) return;
    const controls = animate(0, to, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate(value) {
        node.textContent = String(Math.round(value));
      },
      onComplete() {
        node.textContent = String(to);
      },
    });
    return () => controls.stop();
  }, [to, reduced]);
  return (
    <>
      <span className="sr-only">{to}</span>
      <span aria-hidden ref={ref}>
        {to}
      </span>
    </>
  );
}
