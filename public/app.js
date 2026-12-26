// ==================== 默认数据 ====================

const STORE_KEY = 'ourLittleWorldDataV1';

const defaultData = {
    daily: [
        {
            id: 'd1',
            date: '2026-01-01',
            title: '我们的第一个小回忆',
            text: '在这里记录平凡而开心的日子。',
            tag: '日常',
            photo: ''
        }
    ],
    history: [
        {
            id: 'h1',
            date: '2025-01-01',
            title: '故事的开始',
            text: '在这里写下你们第一次相遇的故事。',
            photo: ''
        },
        {
            id: 'h2',
            date: '2025-02-14',
            title: '第一次特别的约会',
            text: '记录那个让你们印象深刻的日子。',
            photo: ''
        }
    ],
    cinema: [
        {
            id: 'c1',
            date: '2025-01-01',
            title: '一起看的第一部电影',
            text: '记录看完电影后的感受。',
            rating: 5
        }
    ],
    treasure: [
        {
            id: 't1',
            date: '2025-01-01',
            title: '一件有纪念意义的小东西',
            text: '写下它的来历。',
            photo: ''
        }
    ],
    future: [
        {
            id: 'f1',
            title: '一起去看海',
            text: '找一个天气晴朗的日子去海边走走。',
            done: false
        },
        {
            id: 'f2',
            title: '一起完成一次旅行',
            text: '把想去的地方加入清单。',
            done: false
        }
    ]
};

const MAX_PHOTOS = 6;
const TOTAL_PHOTO_LIMIT = 3500000;

const PHOTO_TABLES = [
    'daily',
    'history',
    'cinema',
    'treasure'
];


// ==================== 云端数据库 ====================

async function cloud(type, action, item, id, query = {}) {

    const params = new URLSearchParams({
        type,
        ...query
    });

    const response = await fetch(

        '/api/memories' +
        (action ? '' : '?' + params.toString()),

        action
            ? {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    type,
                    action,
                    item,
                    id
                })
            }
            : {
                cache: 'no-store'
            }

    );

    if (
        response.redirected ||
        response.status === 401
    ) {
        location.href = '/login';
        throw Error('请重新登录');
    }

    if (response.status === 413) {
        throw Error('照片太大，请减少照片数量。');
    }

    if (
        !response.headers
            .get('content-type')
            ?.includes('application/json')
    ) {
        throw Error('服务器返回异常，请检查 API。');
    }

    const data = await response.json();

    if (!response.ok) {
        throw Error(data.error || '数据库操作失败');
    }

    return data;
}


// ==================== 加载记录 ====================

async function loadData() {

    const types = [
        'daily',
        'history',
        'cinema',
        'treasure',
        'future'
    ];

    return Object.fromEntries(
        await Promise.all(
            types.map(async t => [
                t,
                await cloud(t)
            ])
        )
    );
}


async function loadPageRecords(type) {

    if (PHOTO_TABLES.includes(type)) {

        return cloud(
            type,
            undefined,
            undefined,
            undefined,
            {
                view: 'summary'
            }
        );

    }

    return cloud(type);
}


// ==================== 获取单条完整记录 ====================

async function loadRecord(type, id) {

    return cloud(
        type,
        undefined,
        undefined,
        undefined,
        {
            id: String(id)
        }
    );

}


// ==================== 图片地址 ====================

function memoryPhotoURL(type, id, index) {

    const params = new URLSearchParams({
        type,
        id: String(id),
        image: String(index)
    });

    return '/api/memories?' + params.toString();

}


// ==================== 工具函数 ====================

function fail(e) {
    alert(e.message || '操作失败，请重试');
}


function esc(s = '') {

    return String(s).replace(
        /[&<>"']/g,
        c => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[c])
    );

}


function todayCN() {

    return new Intl.DateTimeFormat(
        'zh-CN',
        {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
        }
    ).format(new Date());

}


function localDate() {

    const d = new Date();

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0')
    ].join('-');

}


function newMemoryId() {

    return crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()) + Math.random().toString(36).slice(2);

}


document.addEventListener('DOMContentLoaded', () => {

    const el = document.getElementById('today');

    if (el) {
        el.textContent = todayCN();
    }

});


// ==================== 页面标题 ====================

function pageHeader(title, desc, eyebrow, icon) {

    return `
        <a class="back" href="/">
            ← 返回我们的小镇
        </a>

        <section class="page-hero">

            <p class="eyebrow">
                ${eyebrow || 'OUR LITTLE WORLD'}
            </p>

            <h1>${icon || '♡'} ${title}</h1>

            <p>${desc}</p>

        </section>
    `;

}


// ==================== 图片显示兼容 ====================

function imageMarkup(src, alt) {

    return src
        ? `<img src="${esc(src)}" alt="${esc(alt)}">`
        : '<div class="photo-placeholder">🌷</div>';

}


// ==================== 空白页面 ====================

function empty(text) {

    return `
        <div class="empty">

            🌱 ${text}

            <br>

            <span class="hint">
                点击右上角添加新的记录。
            </span>

        </div>
    `;

}


// ==================== 自动压缩照片 ====================

async function compressMemoryPhoto(file) {

    const supportedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif'
    ];

    if (!supportedTypes.includes(file.type)) {
        throw Error('请选择 JPG、PNG、WebP 或 GIF 图片。');
    }

    if (file.size > 20 * 1024 * 1024) {
        throw Error('单张原始图片不能超过 20MB。');
    }

    const url = URL.createObjectURL(file);

    try {

        const image = new Image();

        image.src = url;

        await image.decode();

        let scale = Math.min(
            1,
            1280 / Math.max(
                image.naturalWidth,
                image.naturalHeight
            )
        );

        const canvas = document.createElement('canvas');

        const ctx = canvas.getContext('2d');

        if (!ctx) {
            throw Error('无法处理图片。');
        }

        for (let i = 0; i < 8; i++) {

            canvas.width = Math.max(
                1,
                Math.round(image.naturalWidth * scale)
            );

            canvas.height = Math.max(
                1,
                Math.round(image.naturalHeight * scale)
            );

            ctx.fillStyle = '#ffffff';

            ctx.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            ctx.drawImage(
                image,
                0,
                0,
                canvas.width,
                canvas.height
            );

            const photo = canvas.toDataURL(
                'image/jpeg',
                0.78
            );

            if (photo.length <= 450000) {
                return photo;
            }

            scale *= 0.78;
        }

        throw Error('照片无法压缩，请选择其他图片。');

    } finally {

        URL.revokeObjectURL(url);

    }

}


// ==================== 页面配置 ====================

async function setupPage(type) {
    if (!document.getElementById('memory-month-css')) {
        const stylesheet = document.createElement('link');
        stylesheet.id = 'memory-month-css';
        stylesheet.rel = 'stylesheet';
        stylesheet.href = '/month-nav.css';
        document.head.appendChild(stylesheet);
    }

    const config = {

        daily: {
            title: '我们的日常',
            desc: '平凡日子里的小小闪光，都值得被好好收藏。',
            eyebrow: 'LITTLE MOMENTS',
            icon: '🏡',
            add: '添加一段日常',
            edit: '编辑这段日常',
            kind: 'card'
        },

        history: {
            title: '我们的历史',
            desc: '从第一次相遇开始，一页一页写下属于我们的故事。',
            eyebrow: 'OUR STORY',
            icon: '📖',
            add: '添加一个重要日子',
            edit: '编辑这段历史',
            kind: 'timeline'
        },

        cinema: {
            title: '电影小屋',
            desc: '那些一起看过的电影，也成为了我们的共同记忆。',
            eyebrow: 'MOVIE NIGHTS',
            icon: '🎬',
            add: '添加一部电影',
            edit: '编辑电影',
            kind: 'movie'
        },

        treasure: {
            title: '回忆宝箱',
            desc: '照片、礼物、票根和小秘密，都可以放进这个宝箱。',
            eyebrow: 'OUR TREASURES',
            icon: '💎',
            add: '放入一件珍藏',
            edit: '编辑这件珍藏',
            kind: 'card'
        }

    }[type];

    if (!config) {
        return;
    }


    // ==================== 加载数据 ====================

    let list;

    try {
        list = await loadPageRecords(type);
    } catch (e) {
        fail(e);
        return;
    }

    let editingId = null;
    let busy = false;
    let photos = [];
    let photosChanged = false;
    let selectedYear = 'all';


    // ==================== 创建页面 ====================

    document.getElementById('page-content').innerHTML =

        pageHeader(
            config.title,
            config.desc,
            config.eyebrow,
            config.icon
        ) +

        `
        <div class="toolbar-row">

            <h2>

                ✧ 已收藏的回忆

                <span
                    id="entry-count"
                    style="color:#a28e70;font-size:12px"
                >
                    (${list.length})
                </span>

            </h2>

            <div class="memory-toolbar-actions">

                <select
                    id="year-filter"
                    class="year-filter"
                    aria-label="选择年份"
                >
                    <option value="all">全部年份</option>
                </select>

                <button
                    class="btn"
                    id="add-btn"
                    type="button"
                >
                    ＋ ${config.add}
                </button>

            </div>

        </div>


        <section class="form-panel" id="form-panel">

            <h3
                id="entry-form-title"
                style="margin:0 0 16px;font-size:16px"
            >
                ${config.add}
            </h3>

            <form id="entry-form">

                <div class="form-grid">

                    <div class="field">

                        <label>日期</label>

                        <input
                            type="date"
                            name="date"
                            value="${localDate()}"
                        >

                    </div>


                    <div class="field">

                        <label>
                            ${type === 'cinema'
                                ? '电影名称'
                                : '标题'}
                        </label>

                        <input
                            name="title"
                            maxlength="500"
                            required
                            placeholder="给这段回忆起个名字"
                        >

                    </div>


                    <div class="field full">

                        <label>故事 / 备注</label>

                        <textarea
                            name="text"
                            maxlength="50000"
                            placeholder="写下你的回忆……"
                        ></textarea>

                    </div>


                    ${type === 'daily' ? `

                        <div class="field">

                            <label>分类</label>

                            <input
                                name="tag"
                                placeholder="例如：约会、旅行、生活"
                            >

                        </div>

                    ` : ''}


                    ${type === 'cinema' ? `

                        <div class="field">

                            <label>喜欢程度</label>

                            <select name="rating">

                                <option value="5">★★★★★</option>
                                <option value="4">★★★★</option>
                                <option value="3">★★★</option>
                                <option value="2">★★</option>
                                <option value="1">★</option>

                            </select>

                        </div>

                    ` : ''}


                    <!-- 多照片上传 -->

                    <div class="field full">

                        <div class="memory-photo-heading">

                            <label>添加照片（可选）</label>

                            <span id="photo-count">
                                0 / 6
                            </span>

                        </div>

                        <span class="hint">
                            第一张照片将作为封面，
                            最多添加六张。
                        </span>

                        <div
                            class="memory-gallery-preview"
                            id="photo-preview"
                        ></div>

                        <input
                            type="file"
                            id="photo-input"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            multiple
                            hidden
                        >

                        <button
                            type="button"
                            class="memory-upload-btn"
                            id="choose-photos"
                        >
                            ＋ 选择照片
                        </button>

                        <p
                            class="hint"
                            id="photo-status"
                            role="status"
                        ></p>

                    </div>

                </div>


                <div class="form-actions">

                    <button
                        type="button"
                        class="btn secondary"
                        id="cancel-btn"
                    >
                        取消
                    </button>

                    <button
                        class="btn"
                        type="submit"
                        id="save-entry"
                    >
                        保存这段回忆 ♥
                    </button>

                </div>

            </form>

        </section>

        <div class="memory-month-layout">
            <nav id="month-jump" class="memory-month-nav" aria-label="月份快捷导航">
                <div class="memory-month-buttons"></div>
            </nav>
            <div id="entries"></div>
        </div>

    `;


    // ==================== 获取页面元素 ====================

    const panel =
        document.getElementById('form-panel');

    const form =
        document.getElementById('entry-form');

    const addBtn =
        document.getElementById('add-btn');

    const cancelBtn =
        document.getElementById('cancel-btn');

    const saveBtn =
        document.getElementById('save-entry');

    const formTitle =
        document.getElementById('entry-form-title');

    const target =
        document.getElementById('entries');

    const yearFilter =
        document.getElementById('year-filter');

    const monthJump =
        document.getElementById('month-jump');

    const photoPreview =
        document.getElementById('photo-preview');

    const photoInput =
        document.getElementById('photo-input');

    const choosePhotos =
        document.getElementById('choose-photos');

    const photoStatus =
        document.getElementById('photo-status');


    // ==================== 年份筛选 ====================

    function updateYearOptions() {

        const years = [...new Set(

            list
                .map(record =>
                    String(record.date || '').slice(0, 4)
                )
                .filter(year => /^\d{4}$/.test(year))

        )].sort((a, b) => Number(b) - Number(a));

        if (
            selectedYear !== 'all' &&
            !years.includes(selectedYear)
        ) {
            selectedYear = 'all';
        }

        yearFilter.innerHTML =

            '<option value="all">全部年份</option>' +

            years.map(year => `

                <option value="${esc(year)}">
                    ${esc(year)} 年
                </option>

            `).join('');

        yearFilter.value = selectedYear;
    }


    yearFilter.onchange = () => {

        selectedYear = yearFilter.value;

        render();

    };


    function filteredRecords() {

        return list

            .filter(record =>

                selectedYear === 'all' ||

                String(record.date || '')
                    .startsWith(selectedYear + '-')

            )

            .sort((a, b) =>

                (b.date || '').localeCompare(
                    a.date || ''
                )

            );

    }


    // ==================== 右侧月份快捷导航 ====================
    const monthButtons = monthJump.querySelector('.memory-month-buttons');

    function syncMonthDisabled() {
        monthButtons.querySelectorAll('button').forEach(button => {
            button.disabled = busy || !button.dataset.targetMonth;
        });
    }

    function updateMonthOptions(records) {
        // 只显示有回忆的月份，按日期从新到旧分组。
        const previous = monthButtons.querySelector('[aria-current="true"]')
            ?.dataset.targetMonth;
        const months = [...new Set(records.map(record =>
            String(record.date || '').slice(0, 7)
        ).filter(value => /^\d{4}-(0[1-9]|1[0-2])$/.test(value)))]
            .sort((a, b) => b.localeCompare(a));
        const byYear = new Map();
        for (const value of months) {
            const year = value.slice(0, 4);
            if (!byYear.has(year)) byYear.set(year, []);
            byYear.get(year).push(value);
        }
        const active = months.includes(previous) ? previous : months[0];
        const groups = [...byYear].map(([year, values]) => {
            const group = document.createElement('div');
            group.className = 'memory-month-group';
            const label = document.createElement('div');
            label.className = 'memory-month-year';
            label.textContent = year;
            const items = document.createElement('div');
            items.className = 'memory-month-items';
            for (const value of values) {
                const month = Number(value.slice(5));
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = month + ' 月';
                button.dataset.targetMonth = value;
                button.disabled = busy;
                button.title = '跳转至 ' + year + ' 年 ' + month + ' 月';
                button.setAttribute('aria-label', button.title);
                if (active === value) button.setAttribute('aria-current', 'true');
                items.appendChild(button);
            }
            group.append(label, items);
            return group;
        });
        monthJump.hidden = groups.length === 0;
        monthButtons.replaceChildren(...groups);
    }

    monthButtons.addEventListener('click', e => {
        const button = e.target.closest('button');
        if (!button || busy || button.disabled) return;
        const month = button.dataset.targetMonth;
        if (!month) return;

        const record = [...target.querySelectorAll('[data-memory-month]')]
            .find(article => article.dataset.memoryMonth === month);
        if (!record) return;

        monthButtons.querySelectorAll('button').forEach(item => {
            item.removeAttribute('aria-current');
        });
        button.setAttribute('aria-current', 'true');

        const topbar = document.querySelector('.topbar');
        let offset = (topbar?.getBoundingClientRect().height || 0) + 16;

        // 手机端为顶部快捷栏，需要预留它的高度。
        if (window.matchMedia('(max-width: 700px)').matches) {
            offset += monthJump.getBoundingClientRect().height + 8;
        }

        record.style.scrollMarginTop = offset + 'px';
        const reducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches;
        record.scrollIntoView({
            behavior: reducedMotion ? 'auto' : 'smooth',
            block: 'start'
        });

        if (!reducedMotion && typeof record.animate === 'function') {
            record.animate([
                { outline: '3px solid #789b62', outlineOffset: '3px' },
                { outline: '3px solid transparent', outlineOffset: '3px' }
            ], { duration: 1800, easing: 'ease-out' });
        }
    });


    // ==================== 共用照片排序组件 ====================
    function updatePhotoCount() {
        document.getElementById('photo-count').textContent =
            photos.length + ' / ' + MAX_PHOTOS;
        choosePhotos.disabled = busy || photos.length >= MAX_PHOTOS;
    }

    let photoSorter;
    function renderPhotoPreview() {
        photoSorter?.destroy();
        photoSorter = MemoryGallery.mountSorter(photoPreview, {
            photos,
            disabled: busy,
            onChange(next) {
                photos = next;
                photosChanged = true;
                updatePhotoCount();
            }
        });
        updatePhotoCount();
    }


    // ==================== 选择照片 ====================

    choosePhotos.onclick = () => {

        if (!busy) {
            photoInput.click();
        }

    };


    photoInput.onchange = async () => {

        const files = Array.from(
            photoInput.files || []
        );

        photoInput.value = '';

        if (!files.length || busy) {
            return;
        }

        if (
            photos.length + files.length > MAX_PHOTOS
        ) {

            photoStatus.textContent =
                '每条记录最多可以添加六张照片。';

            return;
        }

        setBusy(true);

        photoStatus.textContent =
            '正在压缩照片，请稍等……';

        try {

            const nextPhotos = [];

            for (const file of files) {

                const photo =
                    await compressMemoryPhoto(file);

                nextPhotos.push(photo);

            }

            const combined = [
                ...photos,
                ...nextPhotos
            ];

            const totalSize = combined.reduce(

                (total, photo) =>
                    total + photo.length,

                0

            );

            if (totalSize > TOTAL_PHOTO_LIMIT) {

                throw Error(
                    '照片总大小超过限制，请减少较大的照片。'
                );

            }

            photos = combined;

            photosChanged = true;

            photoStatus.textContent = '';

        } catch (e) {

            photoStatus.textContent = e.message;

        } finally {

            setBusy(false);

        }

    };


    // ==================== 防止重复操作 ====================

    function setBusy(value) {

        busy = value;

        addBtn.disabled = value;
        cancelBtn.disabled = value;
        saveBtn.disabled = value;
        yearFilter.disabled = value;
        syncMonthDisabled();

        target.querySelectorAll(
            '[data-edit], [data-delete]'
        ).forEach(button => {

            button.disabled = value;

        });

        renderPhotoPreview();

    }


    // ==================== 重置表单 ====================

    function resetForm() {

        editingId = null;

        photos = [];

        photosChanged = false;

        form.reset();

        form.elements.namedItem('date').value =
            localDate();

        formTitle.textContent =
            config.add;

        saveBtn.textContent =
            '保存这段回忆 ♥';

        photoStatus.textContent = '';

        renderPhotoPreview();

    }


    // ==================== 添加记录 ====================

    addBtn.onclick = () => {

        if (busy) {
            return;
        }

        if (
            panel.classList.contains('open') &&
            editingId === null
        ) {

            resetForm();

            panel.classList.remove('open');

            return;

        }

        resetForm();

        panel.classList.add('open');

        form.elements.namedItem('title').focus();

    };


    cancelBtn.onclick = () => {

        if (busy) {
            return;
        }

        resetForm();

        panel.classList.remove('open');

    };


    // ==================== 编辑已有记录 ====================

    async function startEdit(id) {

        if (busy) {
            return;
        }

        setBusy(true);

        try {

            const record =
                await loadRecord(type, id);

            resetForm();

            editingId = String(record.id);

            form.elements.namedItem('date').value =
                String(record.date || '').slice(0, 10);

            form.elements.namedItem('title').value =
                record.title || '';

            form.elements.namedItem('text').value =
                record.text || '';


            if (type === 'daily') {

                form.elements.namedItem('tag').value =
                    record.tag || '';

            }


            if (type === 'cinema') {

                form.elements.namedItem('rating').value =

                    String(
                        Math.max(
                            1,
                            Math.min(
                                5,
                                Math.round(
                                    Number(record.rating) || 5
                                )
                            )
                        )
                    );

            }


            // 读取原来的所有照片

            photos = Array.isArray(record.photos)

                ? record.photos.slice(0, MAX_PHOTOS)

                : [];


            photosChanged = false;


            formTitle.textContent =
                config.edit;

            saveBtn.textContent =
                '保存修改 ♥';


            panel.classList.add('open');

            renderPhotoPreview();


            panel.scrollIntoView({

                behavior: 'smooth',

                block: 'start'

            });

            form.elements.namedItem('title').focus({
                preventScroll: true
            });

        } catch (e) {

            fail(e);

        } finally {

            setBusy(false);

        }

    }


    // ==================== 记录操作按钮 ====================

    function recordButtons(id) {

        return `

            <div class="memory-record-actions">

                <button
                    class="btn"
                    type="button"
                    data-edit="${esc(id)}"
                >
                    ✎ 编辑
                </button>

                <button
                    class="btn secondary"
                    type="button"
                    data-delete="${esc(id)}"
                >
                    删除
                </button>

            </div>

        `;

    }


    // ==================== 卡片封面 ====================

    function recordCover(record) {

        if (!record.photoCount) {

            return `
                <div class="memory-cover-placeholder">
                    ${type === 'treasure'
                        ? '🎁'
                        : type === 'cinema'
                            ? '🎞️'
                            : '🌼'}
                </div>
            `;

        }

        const url = memoryPhotoURL(
            type,
            record.id,
            0
        );

        return `

            <button
                class="memory-record-cover"
                type="button"
                data-image="${esc(url)}"
                aria-label="查看封面"
            >

                <img
                    loading="lazy"
                    src="${esc(url)}"
                    alt="${esc(record.title)}"
                >

            </button>

        `;

    }


    // ==================== 记录照片列表 ====================

    function recordPhotos(record, start = 0) {

        const count = Math.min(
            MAX_PHOTOS,
            Number(record.photoCount) || 0
        );

        if (count <= start) {
            return '';
        }

        return `

            <div class="memory-record-photos">

                ${Array.from(

                    {length: count - start},

                    (_, index) => {

                        const photoIndex = start + index;

                        const url = memoryPhotoURL(
                            type,
                            record.id,
                            photoIndex
                        );

                        return `

                            <button
                                type="button"
                                class="memory-record-photo"
                                data-image="${esc(url)}"
                                aria-label="查看照片 ${photoIndex + 1}"
                            >

                                <img
                                    loading="lazy"
                                    src="${esc(url)}"
                                    alt="照片 ${photoIndex + 1}"
                                >

                            </button>

                        `;

                    }

                ).join('')}

            </div>

        `;

    }


    // ==================== 渲染页面 ====================

    function render() {

        const records = filteredRecords();
        updateMonthOptions(records);

        document.getElementById(
            'entry-count'
        ).textContent =

            '(' + records.length + ')';


        if (!records.length) {

            target.innerHTML = empty(

                selectedYear === 'all'

                    ? '这里还很安静，等着你们放进新的回忆。'

                    : selectedYear + ' 年还没有记录。'

            );

            return;

        }


        // ==================== 历史时间线 ====================

        if (config.kind === 'timeline') {

            target.innerHTML = `

                <div class="timeline">

                    ${records.map(record => `

                        <article class="timeline-item" data-memory-month="${esc(String(record.date || '').slice(0, 7))}">

                            <time>
                                ${esc(record.date || '')}
                            </time>

                            <h3>
                                ${esc(record.title)}
                            </h3>

                            <p>
                                ${esc(record.text || '')}
                            </p>

                            ${recordPhotos(record)}

                            ${recordButtons(record.id)}

                        </article>

                    `).join('')}

                </div>

            `;

        }


        // ==================== 日常及回忆宝箱 ====================

        else {

            target.innerHTML = `

                <div class="cards">

                    ${records.map(record => {

                        const rating = Math.max(
                            1,
                            Math.min(
                                5,
                                Math.round(
                                    Number(record.rating) || 5
                                )
                            )
                        );

                        return `

                            <article class="memory-card" data-memory-month="${esc(String(record.date || '').slice(0, 7))}">

                                ${recordCover(record)}

                                <div class="card-body">

                                    <time>
                                        ${esc(record.date || '')}
                                    </time>

                                    <h3>
                                        ${esc(record.title)}
                                    </h3>

                                    ${type === 'cinema' ? `

                                        <div class="stars">

                                            ${'★'.repeat(rating)}
                                            ${'☆'.repeat(5 - rating)}

                                        </div>

                                    ` : ''}

                                    <p>
                                        ${esc(record.text || '')}
                                    </p>

                                    ${record.tag ? `

                                        <span class="tag">
                                            ${esc(record.tag)}
                                        </span>

                                    ` : ''}

                                    ${recordPhotos(record, 1)}

                                    ${recordButtons(record.id)}

                                </div>

                            </article>

                        `;

                    }).join('')}

                </div>

            `;

        }

    }


    // ==================== 点击记录按钮 ====================

    target.addEventListener('click', async e => {

        const button = e.target.closest('button');

        if (!button) {
            return;
        }


        // 查看照片

        if (button.dataset.image !== undefined) {

            const article = button.closest('article');
            const group = [...article.querySelectorAll('[data-image]')];
            MemoryGallery.open(
                group.map(photo => photo.dataset.image),
                group.indexOf(button),
                article.querySelector('h3')?.textContent.trim()
            );

            return;

        }

        if (busy) {
            return;
        }


        // 编辑

        if (button.dataset.edit !== undefined) {

            await startEdit(
                button.dataset.edit
            );

            return;

        }


        // 删除

        if (button.dataset.delete === undefined) {
            return;
        }

        if (!confirm('确定删除这条记录吗？')) {
            return;
        }

        setBusy(true);

        try {

            await cloud(

                type,

                'delete',

                null,

                button.dataset.delete

            );

            if (editingId === button.dataset.delete) {

                resetForm();

                panel.classList.remove('open');

            }

            list = await loadPageRecords(type);

            updateYearOptions();

            render();

        } catch (e) {

            fail(e);

        } finally {

            setBusy(false);

        }

    });


    // ==================== 保存记录 ====================

    form.onsubmit = async e => {

        e.preventDefault();

        if (busy) {
            return;
        }

        const fd = new FormData(form);

        const title = String(
            fd.get('title') || ''
        ).trim();

        if (!title) {

            alert('请输入标题。');

            return;

        }

        const id =
            editingId || newMemoryId();

        const operation =
            editingId ? 'edit' : 'add';

        const item = {

            id,

            date: fd.get('date'),

            title,

            text: String(
                fd.get('text') || ''
            ).trim()

        };


        // 添加记录或修改了照片时才发送照片数组

        if (
            operation === 'add' ||
            photosChanged
        ) {

            item.photos = photos;

        }


        if (type === 'daily') {

            item.tag = String(
                fd.get('tag') || ''
            ).trim();

        }


        if (type === 'cinema') {

            item.rating = fd.get('rating');

        }


        setBusy(true);

        photoStatus.textContent =
            '正在保存……';

        try {

            await cloud(

                type,

                operation,

                item,

                operation === 'edit'
                    ? id
                    : undefined

            );

            resetForm();

            panel.classList.remove('open');

            try {

                list = await loadPageRecords(type);

                updateYearOptions();

                // 如果当前只显示某一年，
                // 保存后切换到新记录所属年份。

                if (
                    selectedYear !== 'all' &&
                    item.date
                ) {

                    selectedYear =
                        String(item.date).slice(0, 4);

                    updateYearOptions();

                }

                render();

            } catch (refreshError) {

                alert(
                    '记录已保存，但列表刷新失败，请重新加载页面。'
                );

            }

        } catch (e) {

            photoStatus.textContent =
                e.message || '保存失败';

        } finally {

            setBusy(false);

        }

    };


    updateYearOptions();

    render();

    renderPhotoPreview();

}


// ==================== 未来车站 ====================

async function setupFuture() {

    let list;

    try {

        list = await cloud('future');

    } catch (e) {

        fail(e);

        return;

    }

    let editingId = null;
    let busy = false;


    document.getElementById('page-content').innerHTML =

        pageHeader(
            '未来车站',
            '还没发生的事情，也值得提前期待。把想一起完成的愿望放在这里吧。',
            'NEXT STOP: TOGETHER',
            '🚂'
        ) +

        `
        <div class="toolbar-row">

            <h2>
                ♡ 我们想一起完成的事
            </h2>

            <button
                class="btn"
                id="add-btn"
                type="button"
            >
                ＋ 添加愿望
            </button>

        </div>


        <section class="form-panel" id="form-panel">

            <h3
                id="wish-form-title"
                style="margin:0 0 16px;font-size:16px"
            >
                添加愿望
            </h3>

            <form id="wish-form">

                <div class="field">

                    <label>愿望名称</label>

                    <input
                        name="title"
                        maxlength="500"
                        required
                        placeholder="例如：一起去看极光"
                    >

                </div>


                <div class="field">

                    <label>小小计划</label>

                    <textarea
                        name="text"
                        maxlength="50000"
                        placeholder="想什么时候去？想做些什么？"
                    ></textarea>

                </div>


                <div class="form-actions">

                    <button
                        class="btn secondary"
                        type="button"
                        id="cancel-btn"
                    >
                        取消
                    </button>

                    <button
                        class="btn"
                        id="save-wish"
                        type="submit"
                    >
                        保存愿望 ♥
                    </button>

                </div>

            </form>

        </section>

        <div class="wish-list" id="wish-list"></div>

    `;


    const panel =
        document.getElementById('form-panel');

    const form =
        document.getElementById('wish-form');

    const target =
        document.getElementById('wish-list');

    const addBtn =
        document.getElementById('add-btn');

    const cancelBtn =
        document.getElementById('cancel-btn');

    const saveBtn =
        document.getElementById('save-wish');

    const formTitle =
        document.getElementById('wish-form-title');


    // ==================== 重置 ====================

    function resetForm() {

        editingId = null;

        form.reset();

        formTitle.textContent = '添加愿望';

        saveBtn.textContent = '保存愿望 ♥';

    }


    function setBusy(value) {

        busy = value;

        addBtn.disabled = value;
        cancelBtn.disabled = value;
        saveBtn.disabled = value;

        target.querySelectorAll(
            'button, input[type="checkbox"]'
        ).forEach(el => {
            el.disabled = value;
        });

    }


    // ==================== 添加愿望 ====================

    addBtn.onclick = () => {

        if (busy) {
            return;
        }

        if (
            panel.classList.contains('open') &&
            editingId === null
        ) {

            resetForm();

            panel.classList.remove('open');

            return;

        }

        resetForm();

        panel.classList.add('open');

        form.elements.namedItem('title').focus();

    };


    cancelBtn.onclick = () => {

        if (busy) {
            return;
        }

        resetForm();

        panel.classList.remove('open');

    };


    // ==================== 编辑愿望 ====================

    function startEdit(id) {

        const record = list.find(
            x => String(x.id) === id
        );

        if (!record || busy) {
            return;
        }

        resetForm();

        editingId = String(record.id);

        form.elements.namedItem('title').value =
            record.title || '';

        form.elements.namedItem('text').value =
            record.text || '';

        formTitle.textContent =
            '编辑愿望';

        saveBtn.textContent =
            '保存修改 ♥';

        panel.classList.add('open');

        panel.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

    }


    // ==================== 渲染愿望 ====================

    function render() {

        target.innerHTML = list.length

            ? list.map(record => `

                <div
                    class="wish ${record.done ? 'done' : ''}"
                    style="flex-wrap:wrap"
                >

                    <input
                        type="checkbox"
                        id="wish-${esc(record.id)}"
                        data-check="${esc(record.id)}"
                        ${record.done ? 'checked' : ''}
                    >

                    <label
                        for="wish-${esc(record.id)}"
                        style="min-width:0;overflow-wrap:anywhere"
                    >

                        ${esc(record.title)}

                        <small>
                            ${esc(record.text || '')}
                        </small>

                    </label>

                    <div class="memory-record-actions">

                        <button
                            class="btn"
                            type="button"
                            data-edit="${esc(record.id)}"
                        >
                            ✎ 编辑
                        </button>

                        <button
                            class="btn secondary"
                            type="button"
                            data-del="${esc(record.id)}"
                        >
                            删除
                        </button>

                    </div>

                </div>

            `).join('')

            : empty(
                '未来还有很多空白，等着你们一起填满。'
            );

    }


    // ==================== 编辑及删除 ====================

    target.addEventListener('click', async e => {

        const button = e.target.closest('button');

        if (!button || busy) {
            return;
        }

        if (button.dataset.edit !== undefined) {

            startEdit(button.dataset.edit);

            return;

        }

        if (button.dataset.del === undefined) {
            return;
        }

        if (!confirm('确定删除这个愿望吗？')) {
            return;
        }

        setBusy(true);

        try {

            await cloud(
                'future',
                'delete',
                null,
                button.dataset.del
            );

            if (editingId === button.dataset.del) {

                resetForm();

                panel.classList.remove('open');

            }

            list = await cloud('future');

            render();

        } catch (e) {

            fail(e);

        } finally {

            setBusy(false);

        }

    });


    // ==================== 完成愿望 ====================

    target.addEventListener('change', async e => {

        const checkbox = e.target;

        if (
            !checkbox.matches('[data-check]') ||
            busy
        ) {
            return;
        }

        const checked = checkbox.checked;

        setBusy(true);

        try {

            await cloud(

                'future',

                'toggle',

                {done: checked},

                checkbox.dataset.check

            );

            const record = list.find(
                x => String(x.id) === checkbox.dataset.check
            );

            if (record) {
                record.done = checked;
            }

            render();

        } catch (e) {

            checkbox.checked = !checked;

            fail(e);

        } finally {

            setBusy(false);

        }

    });


    // ==================== 保存愿望 ====================

    form.onsubmit = async e => {

        e.preventDefault();

        if (busy) {
            return;
        }

        const fd = new FormData(form);

        const title = String(
            fd.get('title') || ''
        ).trim();

        if (!title) {

            alert('请输入愿望名称。');

            return;

        }

        const id =
            editingId || newMemoryId();

        const operation =
            editingId ? 'edit' : 'add';

        const item = {

            id,

            title,

            text: String(
                fd.get('text') || ''
            ).trim()

        };

        if (operation === 'add') {

            item.done = false;

        }

        setBusy(true);

        try {

            await cloud(

                'future',

                operation,

                item,

                operation === 'edit'
                    ? id
                    : undefined

            );

            resetForm();

            panel.classList.remove('open');

            try {

                list = await cloud('future');

                render();

            } catch (refreshError) {

                alert(
                    '愿望已保存，但列表刷新失败，请重新加载页面。'
                );

            }

        } catch (e) {

            fail(e);

        } finally {

            setBusy(false);

        }

    };

    render();

}