
"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./TownCharacter.module.css";
import Fishing from "./Fishing";

type Point = {
    x: number;
    y: number;
};

type Building = {
    href: string;
    name: string;
};

// =========================
// 键盘移动方向
// =========================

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

    const fishingActive = useRef(false);

    const [nearby, setNearby] =
        useState<Building | null>(null);

    const [fishingSpot, setFishingSpot] =
        useState<Point | null>(null);

    useEffect(() => {

        const el = actor.current;
        const map = el?.closest<HTMLElement>(".town-map");

        if (!el || !map) return;

        const buildings = Array.from(
            map.querySelectorAll<HTMLAnchorElement>("a.place")
        );

        // 获取地图上的独立树木元素
        const trees = Array.from(
            map.querySelectorAll<HTMLElement>(
                ".tree, [data-collision='tree']"
            )
        );

        const keys = new Set<string>();

        let position: Point = {
            x: 0.5,
            y: 0.78,
        };

        let target: Point | null = null;

        let activeBuilding: HTMLAnchorElement | null = null;

        let lastFishingSpot: Point | null = null;

        let frame = 0;
        let previous = 0;
        let walkingTime = 0;
        let facing = 1;

        // =========================
        // 游戏参数
        // =========================

        const speed = 145;

        const interactionDistance = 32;

        const collisionRadius = 5;

        const fishingDistance = 35;

        // 树木额外碰撞距离
        const treePadding = 3;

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
        // 获取地图像素颜色
        // =========================

        const getPixel = (p: Point) => {

            if (!collisionData) return null;

            if (
                p.x < 0 ||
                p.x >= 1 ||
                p.y < 0 ||
                p.y >= 1
            ) {
                return null;
            }

            const { width, height, data } = collisionData;

            const x = Math.floor(p.x * width);
            const y = Math.floor(p.y * height);

            const index = (y * width + x) * 4;

            return {
                r: data[index],
                g: data[index + 1],
                b: data[index + 2],
            };
        };

        // =========================
        // 判断是否为水面
        // =========================

        const isWater = (p: Point): boolean => {

            if (p.y < 28 / 176) {
                return false;
            }

            const pixel = getPixel(p);

            if (!pixel) return false;

            const { r, g, b } = pixel;

            return (
                b > 140 &&
                b > r + 25 &&
                b > g + 8
            );
        };

        // =========================
        // 地图图片中的树木碰撞
        // =========================

        const isTreePixel = (p: Point): boolean => {

            const pixel = getPixel(p);

            if (!pixel) return false;

            const { r, g, b } = pixel;

            // 深绿色树叶
            const isTreeLeaf =
                g > r + 20 &&
                g > b + 20 &&
                r < 125 &&
                g < 180;

            // 深棕色树干
            const isTreeTrunk =
                r > g + 15 &&
                g > b + 10 &&
                r < 170 &&
                g < 140 &&
                b < 100;

            return isTreeLeaf || isTreeTrunk;
        };

        // =========================
        // CSS 树木元素碰撞
        // =========================

        const isTreeElement = (p: Point): boolean => {

            const mapRect = map.getBoundingClientRect();

            const playerX =
                mapRect.left +
                map.clientLeft +
                p.x * map.clientWidth;

            const playerY =
                mapRect.top +
                map.clientTop +
                p.y * map.clientHeight;

            for (const tree of trees) {

                const rect = tree.getBoundingClientRect();

                // 忽略隐藏的树木
                if (
                    rect.width === 0 ||
                    rect.height === 0
                ) {
                    continue;
                }

                const left =
                    rect.left - treePadding;

                const right =
                    rect.right + treePadding;

                const top =
                    rect.top - treePadding;

                const bottom =
                    rect.bottom + treePadding;

                if (
                    playerX >= left &&
                    playerX <= right &&
                    playerY >= top &&
                    playerY <= bottom
                ) {
                    return true;
                }
            }

            return false;
        };

        // =========================
        // 判断障碍物
        // =========================

        const isBlocked = (p: Point): boolean => {

            if (!collisionData) return true;

            // 地图边界
            if (
                p.x < 0 ||
                p.x >= 1 ||
                p.y < 0 ||
                p.y >= 1
            ) {
                return true;
            }

            // 天空碰撞
            const isSky = p.y < 28 / 176;

            // 水域碰撞
            const blockedWater = isWater(p);

            // 地图图片中的树木
            const blockedTreePixel = isTreePixel(p);

            // CSS 添加的树木
            const blockedTreeElement = isTreeElement(p);

            return (
                isSky ||
                blockedWater ||
                blockedTreePixel ||
                blockedTreeElement
            );
        };

        // =========================
        // 判断是否可以行走
        // =========================

        const canWalk = (p: Point): boolean => {

            const rx =
                collisionRadius / (map.clientWidth || 1);

            const ry =
                2 / (map.clientHeight || 1);

            // 检测人物脚下及周围位置
            const points: Point[] = [

                p,

                { x: p.x - rx, y: p.y },

                { x: p.x + rx, y: p.y },

                { x: p.x, y: p.y - ry },

                { x: p.x, y: p.y + ry },

                { x: p.x - rx, y: p.y - ry },

                { x: p.x + rx, y: p.y - ry },

                { x: p.x - rx, y: p.y + ry },

                { x: p.x + rx, y: p.y + ry },
            ];

            return points.every(
                point => !isBlocked(point)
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
            // 使用默认位置
        }

        // =========================
        // 保存人物位置
        // =========================

        const savePosition = () => {

            try {

                sessionStorage.setItem(
                    "town-position",
                    JSON.stringify(position)
                );

            } catch {
                // 无法保存时继续运行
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
        // 寻找安全出生位置
        // =========================

        const findSafePosition = (): Point | null => {

            const preferred = clamp(position);

            if (canWalk(preferred)) {
                return preferred;
            }

            const fallback = clamp({
                x: 0.5,
                y: 0.78,
            });

            if (canWalk(fallback)) {
                return fallback;
            }

            for (let y = 0.25; y < 0.99; y += 0.025) {

                for (let x = 0.05; x < 0.95; x += 0.025) {

                    const candidate = clamp({ x, y });

                    if (canWalk(candidate)) {
                        return candidate;
                    }
                }
            }

            return null;
        };

        // =========================
        // 建筑接近检测
        // =========================

        const detectBuilding = () => {

            const mapRect = map.getBoundingClientRect();

            const playerX =
                mapRect.left +
                map.clientLeft +
                position.x * map.clientWidth;

            const playerY =
                mapRect.top +
                map.clientTop +
                position.y * map.clientHeight;

            let closest: HTMLAnchorElement | null = null;

            let minDistance = Infinity;

            for (const building of buildings) {

                const rect =
                    building.getBoundingClientRect();

                const currentScale = parseFloat(
                    getComputedStyle(building).scale
                ) || 1;

                const width =
                    rect.width / currentScale;

                const height =
                    rect.height / currentScale;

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
        // 寻找附近的钓鱼位置
        // =========================

        const findFishingSpot = (): Point | null => {

            if (!collisionData) return null;

            const w = map.clientWidth || 1;
            const h = map.clientHeight || 1;

            for (
                let distance = 8;
                distance <= fishingDistance;
                distance += 3
            ) {

                for (
                    let angle = 0;
                    angle < 360;
                    angle += 15
                ) {

                    const radians =
                        angle * Math.PI / 180;

                    const p: Point = {

                        x:
                            position.x +
                            Math.cos(radians) *
                            distance / w,

                        y:
                            position.y +
                            Math.sin(radians) *
                            distance / h,
                    };

                    // 鱼漂不能出现在树木上
                    if (
                        isWater(p) &&
                        !isTreeElement(p)
                    ) {

                        const cast: Point = {

                            x:
                                p.x +
                                Math.cos(radians) *
                                12 / w,

                            y:
                                p.y +
                                Math.sin(radians) *
                                12 / h,
                        };

                        return (
                            isWater(cast) &&
                            !isTreeElement(cast)
                        )
                            ? cast
                            : p;
                    }
                }
            }

            return null;
        };

        // =========================
        // 检测钓鱼互动
        // =========================

        const detectFishingSpot = () => {

            // 建筑互动优先
            const spot = activeBuilding
                ? null
                : findFishingSpot();

            const changed =

                Boolean(spot) !==
                Boolean(lastFishingSpot) ||

                (
                    spot &&
                    lastFishingSpot &&
                    Math.hypot(
                        spot.x - lastFishingSpot.x,
                        spot.y - lastFishingSpot.y
                    ) > 0.005
                );

            if (changed) {

                lastFishingSpot = spot;

                setFishingSpot(spot);
            }
        };

        // =========================
        // 判断是否正在使用输入框
        // =========================

        const editable = (e: KeyboardEvent) =>

            e.target instanceof Element &&

            !!e.target.closest(
                'input, textarea, select, [contenteditable="true"], button, a'
            );

        // =========================
        // 键盘控制
        // =========================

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

            // 钓鱼期间禁止移动
            if (fishingActive.current) {

                if (directions[k]) {
                    e.preventDefault();
                }

                keys.clear();

                target = null;

                return;
            }

            // Enter 进入建筑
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

        // =========================
        // 键盘松开
        // =========================

        const up = (e: KeyboardEvent) => {

            keys.delete(
                e.key.toLowerCase()
            );
        };

        // =========================
        // 浏览器失去焦点
        // =========================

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
                e.target.closest(
                    "a, button, input, select, textarea"
                )
            ) {

                savePosition();

                return;
            }

            if (fishingActive.current) {
                return;
            }

            const r = map.getBoundingClientRect();

            const destination = clamp({

                x:
                    (e.clientX - r.left - map.clientLeft) /
                    (map.clientWidth || 1),

                y:
                    (e.clientY - r.top - map.clientTop) /
                    (map.clientHeight || 1),
            });

            // 禁止点击水面或树木移动
            if (canWalk(destination)) {

                target = destination;

            } else {

                target = null;
            }
        };

        // =========================
        // 钓鱼期间禁止进入建筑
        // =========================

        const guardBuildingClick = (e: MouseEvent) => {

            if (
                fishingActive.current &&
                e.target instanceof Element &&
                e.target.closest("a.place")
            ) {

                e.preventDefault();

                e.stopPropagation();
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

            // 检查人物初始位置
            if (!initialized) {

                const safe = findSafePosition();

                if (!safe) {

                    frame = requestAnimationFrame(tick);

                    return;
                }

                position = safe;

                initialized = true;
            }

            // =========================
            // 钓鱼状态
            // =========================

            if (fishingActive.current) {

                keys.clear();

                target = null;

                // 人物面向水面
                if (lastFishingSpot) {

                    const dx =
                        lastFishingSpot.x - position.x;

                    if (Math.abs(dx) > 0.001) {

                        facing = dx < 0 ? -1 : 1;

                        el.style.setProperty(
                            "--facing",
                            String(facing)
                        );
                    }
                }

                el.dataset.frame = "idle";

                frame = requestAnimationFrame(tick);

                return;
            }

            // =========================
            // 普通移动状态
            // =========================

            const w = map.clientWidth || 1;
            const h = map.clientHeight || 1;

            position = clamp(position);

            // 防止窗口大小改变后人物进入障碍物
            if (!canWalk(position)) {

                const safe = findSafePosition();

                if (safe) {

                    position = safe;

                    target = null;

                    keys.clear();
                }
            }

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

                // 拆分移动步长
                // 防止人物穿过树木或水面

                const steps = Math.max(
                    1,
                    Math.ceil(travel / 2)
                );

                const moveX =
                    (dx / distance) *
                    travel / w / steps;

                const moveY =
                    (dy / distance) *
                    travel / h / steps;

                for (let i = 0; i < steps; i++) {

                    // 水平方向碰撞

                    const nextX = clamp({

                        x: position.x + moveX,

                        y: position.y,
                    });

                    if (canWalk(nextX)) {

                        position = nextX;
                    }

                    // 垂直方向碰撞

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

                // 遇到障碍物停止自动移动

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

            // =========================
            // 人物行走动画
            // =========================

            const moving =

                Math.hypot(
                    (position.x - before.x) * w,
                    (position.y - before.y) * h
                ) > 0.01;

            walkingTime = moving
                ? walkingTime + dt
                : 0;

            // 更新人物位置

            el.style.left =
                `${position.x * 100}%`;

            el.style.top =
                `${position.y * 100}%`;

            el.style.setProperty(
                "--facing",
                String(facing)
            );

            el.dataset.frame =

                moving &&
                Math.floor(walkingTime * 7) % 2

                    ? "walk"
                    : "idle";

            // 检查附近建筑

            detectBuilding();

            // 检查附近水面

            detectFishingSpot();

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

        map.addEventListener(
            "click",
            guardBuildingClick,
            true
        );

        frame = requestAnimationFrame(tick);

        // =========================
        // 清理事件
        // =========================

        return () => {

            disposed = true;

            collisionImage.onload = null;

            collisionImage.onerror = null;

            cancelAnimationFrame(frame);

            window.removeEventListener(
                "keydown",
                down
            );

            window.removeEventListener(
                "keyup",
                up
            );

            window.removeEventListener(
                "blur",
                blur
            );

            window.removeEventListener(
                "pagehide",
                savePosition
            );

            map.removeEventListener(
                "click",
                click
            );

            map.removeEventListener(
                "click",
                guardBuildingClick,
                true
            );

            activeBuilding?.classList.remove(
                styles.nearbyBuilding
            );

            fishingActive.current = false;

            savePosition();
        };

    }, []);

    // =========================
    // 页面显示
    // =========================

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

            {/* 钓鱼小游戏 */}

            <Fishing
                spot={fishingSpot}
                onFishingChange={(active) => {

                    fishingActive.current = active;

                }}
            />

        </>
    );
}
