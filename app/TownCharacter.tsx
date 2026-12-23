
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

// 键盘移动方向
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

        // =========================
        // 游戏参数
        // =========================

        // 人物移动速度
        const speed = 145;

        // 建筑互动距离
        const interactionDistance = 32;

        // 人物脚下碰撞半径
        const collisionRadius = 5;

        // =========================
        // 加载地图碰撞数据
        // =========================

        let collisionData: ImageData | null = null;
        let initialized = false;
        let disposed = false;

        const collisionImage = new Image();

        collisionImage.onload = () => {
            if (disposed) return;

            const canvas = document.createElement("canvas");

            canvas.width = collisionImage.naturalWidth;
            canvas.height = collisionImage.naturalHeight;

            const ctx = canvas.getContext("2d");

            if (!ctx) return;

            ctx.drawImage(collisionImage, 0, 0);

            collisionData = ctx.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
            );
        };

        collisionImage.onerror = () => {
            console.error("无法加载地图碰撞数据");
        };

        collisionImage.src = "/pixel/town.png";

        // =========================
        // 判断地图障碍物
        // =========================

        const isBlocked = (p: Point): boolean => {
            if (!collisionData) return true;

            if (
                p.x < 0 ||
                p.x >= 1 ||
                p.y < 0 ||
                p.y >= 1
            ) {
                return true;
            }

            const { width, height, data } = collisionData;

            const x = Math.floor(p.x * width);
            const y = Math.floor(p.y * height);

            const index = (y * width + x) * 4;

            const r = data[index];
            const g = data[index + 1];
            const b = data[index + 2];

            // 判断蓝色水域
            const isWater =
                b > 140 &&
                b > r + 25 &&
                b > g + 8;

            // 禁止进入顶部天空
            const isSky = p.y < 28 / 176;

            return isWater || isSky;
        };

        // 检查人物脚下是否可以行走
        const canWalk = (p: Point): boolean => {
            const rx =
                collisionRadius / (map.clientWidth || 1);

            const ry =
                2 / (map.clientHeight || 1);

            return (
                !isBlocked(p) &&
                !isBlocked({
                    x: p.x - rx,
                    y: p.y,
                }) &&
                !isBlocked({
                    x: p.x + rx,
                    y: p.y,
                }) &&
                !isBlocked({
                    x: p.x,
                    y: p.y - ry,
                }) &&
                !isBlocked({
                    x: p.x,
                    y: p.y + ry,
                })
            );
        };

        // =========================
        // 恢复人物上次的位置
        // =========================

        try {
            const saved =
                sessionStorage.getItem("town-position");

            if (saved) {
                const parsed = JSON.parse(saved);

                if (
                    parsed &&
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

        // =========================
        // 地图边界限制
        // =========================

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
                x: Math.max(
                    mx,
                    Math.min(1 - mx, p.x)
                ),

                y: Math.max(
                    my,
                    Math.min(0.99, p.y)
                ),
            };
        };

        // =========================
        // 建筑接近检测
        // =========================

        const detectBuilding = () => {
            const mapRect = map.getBoundingClientRect();

            const playerX =
                mapRect.left +
                position.x * map.clientWidth;

            const playerY =
                mapRect.top +
                position.y * map.clientHeight;

            let closest: HTMLAnchorElement | null = null;
            let minDistance = Infinity;

            for (const building of buildings) {
                const rect =
                    building.getBoundingClientRect();

                const scale =
                    building === activeBuilding
                        ? 1.15
                        : 1;

                const width = rect.width / scale;
                const height = rect.height / scale;

                const centerX =
                    rect.left + rect.width / 2;

                const centerY =
                    rect.top + rect.height / 2;

                const dx = Math.max(
                    Math.abs(playerX - centerX) -
                        width / 2,
                    0
                );

                const dy = Math.max(
                    Math.abs(playerY - centerY) -
                        height / 2,
                    0
                );

                const distance = Math.hypot(dx, dy);

                // 增加少量退出距离，避免建筑反复闪烁
                const limit =
                    building === activeBuilding
                        ? interactionDistance + 8
                        : interactionDistance;

                if (
                    distance <= limit &&
                    distance < minDistance
                ) {
                    minDistance = distance;
                    closest = building;
                }
            }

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

        // =========================
        // 键盘控制
        // =========================

        const editable = (e: KeyboardEvent) =>
            e.target instanceof Element &&
            !!e.target.closest(
                'input, textarea, select, [contenteditable="true"], button, a'
            );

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

            // 按 Enter 进入建筑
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

        const up = (e: KeyboardEvent) => {
            keys.delete(e.key.toLowerCase());
        };

        const blur = () => {
            keys.clear();

            target = null;

            savePosition();
        };

        // =========================
        // 手机及鼠标点击移动
        // =========================

        const click = (e: MouseEvent) => {
            if (
                e.target instanceof Element &&
                e.target.closest("a, button")
            ) {
                savePosition();
                return;
            }

            const r = map.getBoundingClientRect();

            const destination = clamp({
                x: (e.clientX - r.left) / r.width,
                y: (e.clientY - r.top) / r.height,
            });

            // 点击水面时不移动
            if (canWalk(destination)) {
                target = destination;
            } else {
                target = null;
            }
        };

        // =========================
        // 人物移动和动画循环
        // =========================

        const tick = (now: number) => {
            const dt = previous
                ? Math.min(
                      (now - previous) / 1000,
                      0.05
                  )
                : 0;

            previous = now;

            // 等待地图加载完成
            if (!collisionData) {
                frame = requestAnimationFrame(tick);
                return;
            }

            // 检查初始位置是否安全
            if (!initialized) {
                position = clamp(position);

                if (!canWalk(position)) {
                    position = clamp({
                        x: 0.5,
                        y: 0.78,
                    });
                }

                initialized = true;
            }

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

                // 将移动拆成小步，避免穿过障碍物
                const steps = Math.max(
                    1,
                    Math.ceil(travel / 2)
                );

                const moveX =
                    (dx / distance) * travel / w / steps;

                const moveY =
                    (dy / distance) * travel / h / steps;

                for (let i = 0; i < steps; i++) {
                    // 水平方向碰撞检测
                    const nextX = clamp({
                        x: position.x + moveX,
                        y: position.y,
                    });

                    if (canWalk(nextX)) {
                        position = nextX;
                    }

                    // 垂直方向碰撞检测
                    const nextY = clamp({
                        x: position.x,
                        y: position.y + moveY,
                    });

                    if (canWalk(nextY)) {
                        position = nextY;
                    }
                }

                // 到达目标后停止
                if (
                    target &&
                    Math.hypot(
                        (target.x - position.x) * w,
                        (target.y - position.y) * h
                    ) < 0.5
                ) {
                    target = null;
                }

                // 遇到障碍物后停止自动移动
                if (
                    target &&
                    dt > 0 &&
                    Math.hypot(
                        (position.x - before.x) * w,
                        (position.y - before.y) * h
                    ) < 0.001
                ) {
                    target = null;
                }

                // 更新人物朝向
                if (Math.abs(dx) > 0.1) {
                    facing = dx < 0 ? -1 : 1;
                }
            } else if (target) {
                target = null;
            }

            position = clamp(position);

            // 判断人物是否正在移动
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

            // 检查附近建筑
            detectBuilding();

            frame = requestAnimationFrame(tick);
        };

        // =========================
        // 注册事件
        // =========================

        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);
        window.addEventListener("blur", blur);

        window.addEventListener(
            "pagehide",
            savePosition
        );

        map.addEventListener("click", click);

        frame = requestAnimationFrame(tick);

        // =========================
        // 清理事件
        // =========================

        return () => {
            disposed = true;

            collisionImage.onload = null;
            collisionImage.onerror = null;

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
