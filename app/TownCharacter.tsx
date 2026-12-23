
"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./TownCharacter.module.css";

type Point = {
    x: number;
    y: number;
};

type Building = {
    href: string;
    name: string;
};

const directions: Record<string, Point> = {
    w: { x: 0, y: -1 },
    arrowup: { x: 0, y: -1 },

    s: { x: 0, y: 1 },
    arrowdown: { x: 0, y: 1 },

    a: { x: -1, y: 0 },
    arrowleft: { x: -1, y: 0 },

    d: { x: 1, y: 0 },
    arrowright: { x: 1, y: 0 },
};

export default function TownCharacter() {
    const actor = useRef<HTMLDivElement>(null);

    const [nearby, setNearby] = useState<Building | null>(null);

    useEffect(() => {
        const el = actor.current;
        const map = el?.closest<HTMLElement>(".town-map");

        if (!el || !map) return;

        const buildings = Array.from(
            map.querySelectorAll<HTMLAnchorElement>("a.place")
        );

        const keys = new Set<string>();

        let position: Point = { x: 0.5, y: 0.78 };
        let target: Point | null = null;

        let activeBuilding: HTMLAnchorElement | null = null;

        let frame = 0;
        let previous = 0;
        let walkingTime = 0;
        let facing = 1;

        // 人物移动速度
        const speed = 145;

        // 建筑互动距离
        const interactionDistance = 32;

        // 恢复人物上次的位置
        try {
            const saved = sessionStorage.getItem("town-position");

            if (saved) {
                const parsed = JSON.parse(saved);

                if (
                    Number.isFinite(parsed.x) &&
                    Number.isFinite(parsed.y)
                ) {
                    position = parsed;
                }
            }
        } catch {
            // 无法读取时使用默认位置
        }

        // 保存人物位置
        const savePosition = () => {
            try {
                sessionStorage.setItem(
                    "town-position",
                    JSON.stringify(position)
                );
            } catch {
                // 浏览器不允许存储时继续运行
            }
        };

        // 限制人物在地图范围内
        const clamp = (p: Point): Point => {
            const w = map.clientWidth || 1;
            const h = map.clientHeight || 1;

            const mx = Math.min(
                0.49,
                el.offsetWidth / 2 / w
            );

            const my = Math.min(
                0.99,
                el.offsetHeight / h
            );

            return {
                x: Math.max(mx, Math.min(1 - mx, p.x)),
                y: Math.max(my, Math.min(0.99, p.y)),
            };
        };

        // 判断人物是否靠近建筑
        const detectBuilding = () => {
            const mapRect = map.getBoundingClientRect();

            const playerX =
                mapRect.left + position.x * map.clientWidth;

            const playerY =
                mapRect.top + position.y * map.clientHeight;

            let closest: HTMLAnchorElement | null = null;
            let minDistance = Infinity;

            for (const building of buildings) {
                const rect = building.getBoundingClientRect();

                // 使用未放大前的尺寸计算距离
                const scale =
                    building === activeBuilding ? 1.15 : 1;

                const width = rect.width / scale;
                const height = rect.height / scale;

                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;

                const dx = Math.max(
                    Math.abs(playerX - centerX) - width / 2,
                    0
                );

                const dy = Math.max(
                    Math.abs(playerY - centerY) - height / 2,
                    0
                );

                const distance = Math.hypot(dx, dy);

                if (
                    distance <= interactionDistance &&
                    distance < minDistance
                ) {
                    minDistance = distance;
                    closest = building;
                }
            }

            // 建筑没有变化时不重复更新
            if (closest === activeBuilding) return;

            activeBuilding?.classList.remove(
                styles.nearbyBuilding
            );

            activeBuilding = closest;

            if (activeBuilding) {
                activeBuilding.classList.add(
                    styles.nearbyBuilding
                );

                setNearby({
                    href: activeBuilding.href,
                    name:
                        activeBuilding.querySelector("b")
                            ?.textContent || "建筑",
                });
            } else {
                setNearby(null);
            }
        };

        // 判断是否正在使用输入框或其他控件
        const editable = (e: KeyboardEvent) =>
            e.target instanceof Element &&
            !!e.target.closest(
                'input, textarea, select, [contenteditable="true"], button, a'
            );

        // 键盘按下
        const down = (e: KeyboardEvent) => {
            const k = e.key.toLowerCase();

            if (
                editable(e) ||
                e.ctrlKey ||
                e.metaKey ||
                e.altKey
            ) {
                return;
            }

            // 按 Enter 进入附近建筑
            if (k === "enter" && activeBuilding) {
                e.preventDefault();

                if (!e.repeat) {
                    savePosition();

                    window.location.assign(
                        activeBuilding.href
                    );
                }

                return;
            }

            if (!directions[k]) return;

            e.preventDefault();

            keys.add(k);
            target = null;
        };

        // 键盘松开
        const up = (e: KeyboardEvent) => {
            keys.delete(e.key.toLowerCase());
        };

        // 浏览器失去焦点
        const blur = () => {
            keys.clear();
            target = null;
            savePosition();
        };

        // 鼠标及手机触摸移动
        const click = (e: MouseEvent) => {
            if (
                e.target instanceof Element &&
                e.target.closest("a, button")
            ) {
                savePosition();
                return;
            }

            const r = map.getBoundingClientRect();

            target = clamp({
                x: (e.clientX - r.left) / r.width,
                y: (e.clientY - r.top) / r.height,
            });
        };

        // 人物移动和动画循环
        const tick = (now: number) => {
            const dt = previous
                ? Math.min((now - previous) / 1000, 0.05)
                : 0;

            previous = now;

            const w = map.clientWidth || 1;
            const h = map.clientHeight || 1;

            let dx = 0;
            let dy = 0;

            for (const k of keys) {
                dx += directions[k].x;
                dy += directions[k].y;
            }

            if (keys.size) {
                target = null;
            } else if (target) {
                dx = (target.x - position.x) * w;
                dy = (target.y - position.y) * h;
            }

            const distance = Math.hypot(dx, dy);
            const step = speed * dt;

            const before = position;

            if (distance > 0.01) {
                const travel = target
                    ? Math.min(step, distance)
                    : step;

                position = clamp({
                    x:
                        position.x +
                        (dx / distance) * travel / w,

                    y:
                        position.y +
                        (dy / distance) * travel / h,
                });

                if (target && distance <= step) {
                    target = null;
                }

                if (Math.abs(dx) > 0.1) {
                    facing = dx < 0 ? -1 : 1;
                }
            } else if (target) {
                target = null;
            }

            position = clamp(position);

            const moving =
                Math.hypot(
                    (position.x - before.x) * w,
                    (position.y - before.y) * h
                ) > 0.01;

            walkingTime = moving
                ? walkingTime + dt
                : 0;

            // 更新人物位置
            el.style.left = `${position.x * 100}%`;
            el.style.top = `${position.y * 100}%`;

            el.style.setProperty(
                "--facing",
                String(facing)
            );

            // 更新人物行走动画
            el.dataset.frame =
                moving &&
                Math.floor(walkingTime * 7) % 2
                    ? "walk"
                    : "idle";

            // 检查附近的建筑
            detectBuilding();

            frame = requestAnimationFrame(tick);
        };

        // 注册事件
        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);
        window.addEventListener("blur", blur);
        window.addEventListener("pagehide", savePosition);

        map.addEventListener("click", click);

        frame = requestAnimationFrame(tick);

        // 清理事件
        return () => {
            cancelAnimationFrame(frame);

            window.removeEventListener("keydown", down);
            window.removeEventListener("keyup", up);
            window.removeEventListener("blur", blur);

            window.removeEventListener(
                "pagehide",
                savePosition
            );

            map.removeEventListener("click", click);

            activeBuilding?.classList.remove(
                styles.nearbyBuilding
            );

            savePosition();
        };
    }, []);

    return (
        <>
            {/* 像素人物 */}
            <div
                ref={actor}
                className={styles.actor}
                aria-hidden="true"
            >
                <span className={styles.shadow} />
                <span className={styles.sprite} />
            </div>

            {/* 建筑互动提示 */}
            {nearby && (
                <div className={styles.interactionPanel}>
                    <span className={styles.buildingName}>
                        {nearby.name}
                    </span>

                    <a
                        href={nearby.href}
                        className={styles.enterButton}
                    >
                        <span className={styles.enterKey}>
                            Enter
                        </span>

                        进入
                    </a>
                </div>
            )}
        </>
    );
}
