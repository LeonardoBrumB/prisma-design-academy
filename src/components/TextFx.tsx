"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

type Variant = "mask" | "letters" | "bounce" | "neon" | "blur" | "blade";

const CSS = `
.fx-w{display:inline-block;white-space:nowrap}
.fx-m{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.14em;margin-bottom:-.14em}
.fx-i{display:inline-block;transition-property:transform,opacity,filter,text-shadow;transition-delay:calc(var(--i,0)*var(--step,60ms))}
.fx-mask .fx-i{transform:translateY(112%);transition-duration:.9s;transition-timing-function:cubic-bezier(.2,.8,.2,1)}
.fx-letters .fx-i{transform:translateY(112%) rotate(6deg);transition-duration:.8s;transition-timing-function:cubic-bezier(.2,.8,.2,1)}
.fx-bounce .fx-i{transform:translateY(70%) scale(.6) rotate(-8deg);opacity:0;transition-duration:.7s;transition-timing-function:cubic-bezier(.3,1.7,.5,1)}
.fx-neon .fx-i{opacity:.12;transition-duration:.35s;text-shadow:0 0 .5em currentColor}
.fx-blur .fx-i{opacity:0;filter:blur(10px);transform:translateY(10px);transition-duration:1s;transition-timing-function:ease-out}
.fx-blade{clip-path:inset(0 100% 0 0);transition:clip-path 1s cubic-bezier(.7,0,.2,1)}
[data-fx-in="1"].fx-mask .fx-i,[data-fx-in="1"].fx-letters .fx-i{transform:none}
[data-fx-in="1"].fx-bounce .fx-i{transform:none;opacity:1}
[data-fx-in="1"].fx-neon .fx-i{opacity:1;text-shadow:0 0 0 transparent;transition-duration:.35s,.35s,.35s,1.2s}
[data-fx-in="1"].fx-blur .fx-i{opacity:1;filter:none;transform:none}
[data-fx-in="1"].fx-blade{clip-path:inset(0 0 0 0)}
@media (prefers-reduced-motion:reduce){.fx-i,.fx-blade{transition:none!important;transform:none!important;opacity:1!important;filter:none!important;clip-path:none!important}}
`;

function textNodes(root: Node, out: Text[] = []) {
  root.childNodes.forEach((n) => {
    if (n.nodeType === 3 && n.textContent && n.textContent.trim()) out.push(n as Text);
    else if (n.nodeType === 1 && (n as Element).tagName !== "SVG") textNodes(n, out);
  });
  return out;
}

function prep(el: HTMLElement, variant: Variant) {
  if (el.dataset.fx) return;
  if (el.closest("[data-no-fx]") || el.classList.contains("eyebrow")) return;
  const cs = (n: Element) => getComputedStyle(n) as CSSStyleDeclaration & { webkitBackgroundClip: string };
  if (cs(el).webkitBackgroundClip === "text") return;
  if ([...el.querySelectorAll("*")].some((c) => cs(c).webkitBackgroundClip === "text")) return;
  el.dataset.fx = "1";
  el.classList.add(`fx-${variant}`);
  if (variant === "blade") return;
  const label = el.textContent ?? "";
  el.setAttribute("aria-label", label.replace(/\s+/g, " ").trim());
  const perLetter = variant === "letters" || variant === "bounce" || variant === "neon";
  let idx = 0;
  const step = perLetter ? 38 : 75;
  el.style.setProperty("--step", `${step}ms`);
  textNodes(el).forEach((node) => {
    const frag = document.createDocumentFragment();
    const parts = node.textContent!.split(/(\s+)/);
    parts.forEach((p) => {
      if (!p) return;
      if (/^\s+$/.test(p)) {
        frag.appendChild(document.createTextNode(" "));
        return;
      }
      const w = document.createElement("span");
      w.className = variant === "mask" || variant === "letters" ? "fx-w fx-m" : "fx-w";
      w.setAttribute("aria-hidden", "true");
      const units = perLetter ? Array.from(p) : [p];
      units.forEach((u) => {
        const s = document.createElement("span");
        s.className = "fx-i";
        s.textContent = u;
        s.style.setProperty("--i", String(idx++));
        w.appendChild(s);
      });
      frag.appendChild(w);
    });
    node.replaceWith(frag);
  });
}

export default function TextFx({ variant }: { variant: Variant }) {
  const path = usePathname();
  useEffect(() => {
    if (path !== "/") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!document.getElementById("fx-css")) {
      const st = document.createElement("style");
      st.id = "fx-css";
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.fxIn = "1";
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.35, rootMargin: "0px 0px -6% 0px" },
    );
    const t = window.setTimeout(() => {
      document.querySelectorAll<HTMLElement>("main h1, main h2, h1, h2").forEach((el) => {
        if (el.dataset.fxIn) return;
        prep(el, variant);
        if (el.dataset.fx) {
          void el.offsetWidth;
          io.observe(el);
        }
      });
    }, 150);
    return () => {
      window.clearTimeout(t);
      io.disconnect();
    };
  }, [path, variant]);
  return null;
}
