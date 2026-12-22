
"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

const getDate = () =>
  new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date());

export default function Home() {
  const today = useSyncExternalStore(subscribe, getDate, () => "");

  return (
    <div className="map-page">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-icon">🌻</span>
          <span>
            我们的世界
            <small>一个只属于我们的小镇</small>
          </span>
        </a>

        <div className="top-actions">
          <span className="date-pill" id="today">
            {today}
          </span>
        </div>
      </header>

      <main className="main-wrap">
        <section className="welcome">
          <div>
            <p className="eyebrow">WELCOME TO OUR LITTLE WORLD</p>
            <h1>
              欢迎回家，<em>我们</em>。
            </h1>
            <p>
              这里收藏着一起走过的日子，也装着还没实现的梦想。
            </p>
          </div>

          <div className="welcome-stamp">
            ♡
            <br />
            <small>EST. OUR STORY</small>
          </div>
        </section>

        <section className="map-shell">
          <div className="map-heading">
            <span>📍 我们的小镇</span>
            <span className="map-hint">
              点击地图上的建筑，去看看里面的故事
            </span>
          </div>

          <div
            className="town-map"
            role="navigation"
            aria-label="小镇地图"
          >
            <div className="map-sky"></div>
            <div className="river"></div>
            <div className="pond"></div>

            <div className="path path-a"></div>
            <div className="path path-b"></div>
            <div className="path path-c"></div>

            <div className="tree t1">🌳</div>
            <div className="tree t2">🌲</div>
            <div className="tree t3">🌳</div>
            <div className="tree t4">🌲</div>
            <div className="tree t5">🌳</div>

            <div className="flower f1">🌼</div>
            <div className="flower f2">🌷</div>
            <div className="flower f3">🌻</div>
            <div className="flower f4">🌸</div>
            <div className="flower f5">🌼</div>

            <a className="place daily-place" href="daily.html">
              <span className="building">🏡</span>
              <b>我们的日常</b>
              <small>生活里的小确幸</small>
            </a>

            <a className="place history-place" href="history.html">
              <span className="building">📖</span>
              <b>我们的历史</b>
              <small>故事从这里开始</small>
            </a>

            <a className="place cinema-place" href="cinema.html">
              <span className="building">🎬</span>
              <b>电影小屋</b>
              <small>一起看过的光影</small>
            </a>

            <a className="place treasure-place" href="treasure.html">
              <span className="building">💎</span>
              <b>回忆宝箱</b>
              <small>珍藏的小小纪念</small>
            </a>

            <a className="place future-place" href="future.html">
              <span className="building">🚂</span>
              <b>未来车站</b>
              <small>下一站，一起去</small>
            </a>

            <div className="map-sign">
              OUR LITTLE TOWN <span>♥</span>
            </div>
          </div>

          <div className="map-legend">
            <span>🌿 慢慢走，不着急</span>
            <span>♥ 每一处都有我们的故事</span>
            <span>☀️ 今天也要开心</span>
          </div>
        </section>

        <section className="bottom-note">
          <div className="note-icon">✉</div>

          <div>
            <b>写给未来的我们</b>
            <p>
              希望很多年以后，再打开这里，还是会为当时的小事感到开心。
            </p>
          </div>

          <a href="future.html">去看看愿望清单 →</a>
        </section>
      </main>

      <footer>
        用很多很多喜欢，搭建了这个小小世界。 <span>♥</span>
      </footer>
    </div>
  );
}
