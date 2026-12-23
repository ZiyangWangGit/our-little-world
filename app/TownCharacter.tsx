"use client";

import { useEffect, useRef } from "react";
import styles from "./TownCharacter.module.css";

type Point = { x: number; y: number };
const directions: Record<string, Point> = {
  w: { x: 0, y: -1 }, arrowup: { x: 0, y: -1 },
  s: { x: 0, y: 1 }, arrowdown: { x: 0, y: 1 },
  a: { x: -1, y: 0 }, arrowleft: { x: -1, y: 0 },
  d: { x: 1, y: 0 }, arrowright: { x: 1, y: 0 },
};

export default function TownCharacter() {
  const actor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = actor.current;
    const map = el?.closest<HTMLElement>(".town-map");
    if (!el || !map) return;

    const keys = new Set<string>();
    let position: Point = { x: 0.5, y: 0.78 };
    let target: Point | null = null;
    let frame = 0;
    let previous = 0;
    let walkingTime = 0;
    let facing = 1;
    const clamp = (p: Point): Point => {
      const w = map.clientWidth || 1, h = map.clientHeight || 1;
      const mx = Math.min(0.49, el.offsetWidth / 2 / w);
      const my = Math.min(0.99, el.offsetHeight / h);
      return { x: Math.max(mx, Math.min(1 - mx, p.x)), y: Math.max(my, Math.min(0.99, p.y)) };
    };
    const editable = (e: KeyboardEvent) => e.target instanceof Element && !!e.target.closest('input, textarea, select, [contenteditable="true"], button');
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!directions[k] || editable(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); keys.add(k); target = null;
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const blur = () => { keys.clear(); target = null; };
    const click = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest("a, button")) return;
      const r = map.getBoundingClientRect();
      target = clamp({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
    };
    const tick = (now: number) => {
      const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
      previous = now;
      const w = map.clientWidth || 1, h = map.clientHeight || 1;
      let dx = 0, dy = 0;
      for (const k of keys) { dx += directions[k].x; dy += directions[k].y; }
      if (keys.size) target = null;
      else if (target) { dx = (target.x - position.x) * w; dy = (target.y - position.y) * h; }
      const distance = Math.hypot(dx, dy);
      const step = 145 * dt;
      const before = position;
      if (distance > 0.01) {
        const travel = target ? Math.min(step, distance) : step;
        position = clamp({ x: position.x + dx / distance * travel / w, y: position.y + dy / distance * travel / h });
        if (target && distance <= step) target = null;
        if (Math.abs(dx) > 0.1) facing = dx < 0 ? -1 : 1;
      } else if (target) target = null;
      position = clamp(position);
      const moving = Math.hypot((position.x-before.x)*w,(position.y-before.y)*h) > 0.01;
      walkingTime = moving ? walkingTime + dt : 0;
      el.style.left = `${position.x * 100}%`;
      el.style.top = `${position.y * 100}%`;
      el.style.setProperty("--facing", String(facing));
      el.dataset.frame = moving && Math.floor(walkingTime * 7) % 2 ? "walk" : "idle";
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    map.addEventListener("click", click);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      map.removeEventListener("click", click);
    };
  }, []);

  return <div ref={actor} className={styles.actor} aria-hidden="true"><span className={styles.shadow}/><span className={styles.sprite}/></div>;
}
