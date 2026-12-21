"use client";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

type VT = { ready: Promise<void> };
type DocVT = Document & { startViewTransition?: (cb: () => void) => VT };

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => { setDark(document.documentElement.dataset.theme === "dark"); }, []);

  const toggle = () => {
    const next = dark ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("prisma-theme", next); } catch {}
      setDark(next === "dark");
    };
    const d = document as DocVT;
    if (!d.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
    const b = ref.current!.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const t = d.startViewTransition(() => flushSync(apply));
    t.ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 850, easing: "cubic-bezier(.65,0,.2,1)", pseudoElement: "::view-transition-new(root)" },
      ),
    );
  };

  const tr = "transform .6s cubic-bezier(.65,0,.2,1), opacity .4s ease";
  return (
    <button ref={ref} type="button" onClick={toggle} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} className={`grid h-12 w-12 place-items-center rounded-full border-2 border-ink/80 text-ink transition-transform hover:scale-105 active:scale-95 ${className}`}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <mask id={id}>
          <rect width="24" height="24" fill="#fff" />
          <circle cx="12" cy="12" r="6.5" fill="#000" style={{ transform: dark ? "translate(5px,-5px)" : "translate(16px,-16px)", transition: tr }} />
        </mask>
        <circle cx="12" cy="12" r={dark ? 8.5 : 5.2} fill="currentColor" mask={`url(#${id})`} style={{ transition: "r .6s cubic-bezier(.65,0,.2,1)" }} />
        <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ transformOrigin: "12px 12px", transform: dark ? "rotate(70deg) scale(.3)" : "none", opacity: dark ? 0 : 1, transition: tr }}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="2.2" x2="12" y2="4.2" transform={`rotate(${a} 12 12)`} />
          ))}
        </g>
      </svg>
    </button>
  );
}
