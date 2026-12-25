// ==================== 默认数据 ====================

const STORE_KEY = 'ourLittleWorldDataV1';

const defaultData = {

    daily: [
        {
            id: 'd1',
            date: '2026-01-01',
            title: '我们的第一个小回忆',
            text: '把这里换成你们真实的日常故事吧。可以记录一次散步、一顿饭，或者一个普通却开心的晚上。',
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
            text: '写下电影名字、喜欢的片段和看完之后的感受。',
            rating: 5
        }
    ],

    treasure: [
        {
            id: 't1',
            date: '2025-01-01',
            title: '一件有纪念意义的小东西',
            text: '写下它的来历，以及为什么想一直珍藏。',
            photo: ''
        }
    ],

    future: [
        {
            id: 'f1',
            title: '一起去看海',
            text: '找一个天气晴朗的日子，牵着手去海边走走。',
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


// ==================== 云端数据库请求 ====================

async function cloud(type, action, item, id) {

    const r = await fetch(
        '/api/memories' +
        (
            action
                ? ''
                : '?type=' + encodeURIComponent(type)
        ),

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

    if (r.redirected || r.status === 401) {

        location.href = '/login';

        throw Error('请重新登录');

    }

    if (
        !r.headers.get('content-type')
            ?.includes('application/json')
    ) {
        throw Error('服务器返回异常，请检查 API 或重新登录。');
    }

    const data = await r.json();

    if (!r.ok) {
        throw Error(data.error || '数据库操作失败');
    }

    return data;
}


// ==================== 加载全部数据 ====================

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
            types.map(
                async t => [t, await cloud(t)]
            )
        )
    );

}


// ==================== 错误提示 ====================

function fail(e) {

    alert(
        e.message ||
        '操作失败，请重试'
    );

}


// ==================== HTML 安全处理 ====================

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


// ==================== 日期 ====================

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

document.addEventListener(
    'DOMContentLoaded',
    () => {

        const el = document.getElementById('today');

        if (el) {
            el.textContent = todayCN();
        }

    }
);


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

            <h1>
                ${icon || '♡'} ${title}
            </h1>

            <p>${desc}</p>

        </section>
    `;

}


// ==================== 图片显示 ====================

function imageMarkup(src, alt) {

    return src

        ? `<img src="${esc(src)}" alt="${esc(alt)}">`

        : `<div class="photo-placeholder">🌷</div>`;

}


// ==================== 空白记录 ====================

function empty(text) {

    return `
        <div class="empty">

            🌱 ${text}

            <br>

            <span class="hint">
                点击右上角的「添加记录」，开始收藏你们的故事。
            </span>

        </div>
    `;

}


// ==================== 读取上传照片 ====================

function readMemoryPhoto(file) {

    if (file.size > 2 * 1024 * 1024) {
        throw Error('图片请控制在 2MB 以内。');
    }

    const allowedTypes = [
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/gif'
    ];

    if (!allowedTypes.includes(file.type)) {
        throw Error('请选择 PNG、JPEG、WebP 或 GIF 图片。');
    }

    return new Promise((resolve, reject) => {

        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);

        reader.onerror = () => {
            reject(Error('图片读取失败，请重新选择。'));
        };

        reader.readAsDataURL(file);

    });

}


// ==================== 页面初始化 ====================

async function setupPage(type) {

    const config = {

        daily: {
            title: '我们的日常',
            desc: '平凡日子里的小小闪光，都值得被好好收藏。',
            eyebrow: 'LITTLE MOMENTS',
            icon: '🏡',
            add: '添加一段日常',
            fields: ['date', 'title', 'text', 'tag', 'photo'],
            kind: 'card'
        },

        history: {
            title: '我们的历史',
            desc: '从第一次相遇开始，一页一页写下属于我们的故事。',
            eyebrow: 'OUR STORY',
            icon: '📖',
            add: '添加一个重要日子',
            fields: ['date', 'title', 'text', 'photo'],
            kind: 'timeline'
        },

        cinema: {
            title: '电影小屋',
            desc: '那些一起看过的电影，也成为了我们的共同记忆。',
            eyebrow: 'MOVIE NIGHTS',
            icon: '🎬',
            add: '添加一部电影',
            fields: ['date', 'title', 'text', 'rating'],
            kind: 'movie'
        },

        treasure: {
            title: '回忆宝箱',
            desc: '照片、礼物、票根和小秘密，都可以放进这个宝箱。',
            eyebrow: 'OUR TREASURES',
            icon: '💎',
            add: '放入一件珍藏',
            fields: ['date', 'title', 'text', 'photo'],
            kind: 'card'
        }

    }[type];

    if (!config) {
        return;
    }


    // ==================== 加载数据库 ====================

    let list;

    try {

        list = await cloud(type);

    } catch (e) {

        fail(e);
        return;

    }


    // 当前正在编辑的记录编号

    let editingId = null;

    let busy = false;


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

            <button
                class="btn"
                id="add-btn"
                type="button"
            >
                ＋ ${config.add}
            </button>

        </div>


        <section
            class="form-panel"
            id="form-panel"
        >

            ${
                type === 'history'

                    ? `
                        <h3
                            id="history-form-title"
                            style="margin:0 0 16px;font-size:16px"
                        >
                            添加一个重要日子
                        </h3>
                    `

                    : ''
            }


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
                            ${type === 'cinema' ? '电影名称' : '标题'}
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
                            placeholder="写下当时发生了什么、你的感受……"
                        ></textarea>

                    </div>


                    ${
                        type === 'daily'

                            ? `
                                <div class="field">

                                    <label>分类</label>

                                    <input
                                        name="tag"
                                        placeholder="例如：约会、旅行、生活"
                                    >

                                </div>
                            `

                            : ''
                    }


                    ${
                        type === 'cinema'

                            ? `
                                <div class="field">

                                    <label>喜欢程度（1-5 星）</label>

                                    <select name="rating">
                                        <option value="5">★★★★★</option>
                                        <option value="4">★★★★</option>
                                        <option value="3">★★★</option>
                                        <option value="2">★★</option>
                                        <option value="1">★</option>
                                    </select>

                                </div>
                            `

                            : ''
                    }


                    ${
                        ['daily', 'history', 'treasure'].includes(type)

                            ? `
                                <div class="field full">

                                    <label>添加照片（可选）</label>

                                    <input
                                        type="file"
                                        name="photo"
                                        accept="image/png,image/jpeg,image/webp,image/gif"
                                    >

                                    <span class="hint">
                                        照片暂时保存在云端数据库中，
                                        支持 PNG、JPEG、WebP、GIF。
                                    </span>

                                </div>
                            `

                            : ''
                    }


                    ${
                        type === 'history'

                            ? `
                                <div
                                    class="field full"
                                    id="history-photo-preview"
                                    hidden
                                    style="display:none"
                                >

                                    <label>当前照片</label>

                                    <img
                                        id="history-current-photo"
                                        alt="当前历史记录照片"
                                        style="
                                            max-width:100%;
                                            max-height:160px;
                                            object-fit:contain;
                                            align-self:flex-start;
                                            border-radius:9px;
                                        "
                                    >

                                    <span class="hint">
                                        不选择新照片，将保留原来的照片。
                                    </span>

                                </div>
                            `

                            : ''
                    }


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
                        id="save-entry"
                        type="submit"
                    >
                        保存这段回忆 ♥
                    </button>

                </div>


            </form>

        </section>


        <div id="entries"></div>

    `;


    // ==================== 获取页面元素 ====================

    const panel = document.getElementById('form-panel');

    const form = document.getElementById('entry-form');

    const addBtn = document.getElementById('add-btn');

    const cancelBtn = document.getElementById('cancel-btn');

    const saveBtn = document.getElementById('save-entry');

    const historyHeading =
        document.getElementById('history-form-title');

    const photoPreview =
        document.getElementById('history-photo-preview');

    const currentPhoto =
        document.getElementById('history-current-photo');

    const target =
        document.getElementById('entries');


    // ==================== 显示原来的照片 ====================

    function showCurrentPhoto(photo) {

        if (!photoPreview || !currentPhoto) {
            return;
        }

        photoPreview.hidden = !photo;

        photoPreview.style.display =
            photo ? 'flex' : 'none';

        if (photo) {

            currentPhoto.src = photo;

        } else {

            currentPhoto.removeAttribute('src');

        }

    }


    // ==================== 重置表单 ====================

    function resetForm() {

        editingId = null;

        form.reset();

        form.elements.namedItem('date').value =
            localDate();

        saveBtn.textContent =
            '保存这段回忆 ♥';

        if (historyHeading) {

            historyHeading.textContent =
                config.add;

        }

        showCurrentPhoto('');

    }


    // ==================== 防止重复提交 ====================

    function setBusy(value) {

        busy = value;

        addBtn.disabled = value;

        cancelBtn.disabled = value;

        saveBtn.disabled = value;

        target
            .querySelectorAll('[data-edit], [data-delete]')
            .forEach(b => {
                b.disabled = value;
            });

    }


    // ==================== 添加按钮 ====================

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


    // ==================== 取消按钮 ====================

    cancelBtn.onclick = () => {

        if (busy) {
            return;
        }

        resetForm();

        panel.classList.remove('open');

    };


    // ==================== 编辑历史记录 ====================

    function startEdit(id) {

        if (
            type !== 'history' ||
            busy
        ) {
            return;
        }

        const record = list.find(
            x => String(x.id) === id
        );

        if (!record) {
            return;
        }

        resetForm();


        // 保存当前编辑的记录编号

        editingId = String(record.id);


        // 自动填写原来的日期

        form.elements.namedItem('date').value =
            String(record.date || '').slice(0, 10);


        // 自动填写原来的标题

        form.elements.namedItem('title').value =
            record.title || '';


        // 自动填写原来的故事

        form.elements.namedItem('text').value =
            record.text || '';


        // 修改表单标题

        historyHeading.textContent =
            '编辑这段历史';


        // 修改保存按钮文字

        saveBtn.textContent =
            '保存修改 ♥';


        // 显示原来的照片

        showCurrentPhoto(record.photo || '');


        // 打开表单

        panel.classList.add('open');


        // 自动滚动到编辑区域

        panel.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

        form.elements.namedItem('title').focus({
            preventScroll: true
        });

    }


    // ==================== 渲染记录 ====================

    function render() {

        document.getElementById('entry-count').textContent =

            '(' + list.length + ')';


        if (!list.length) {

            target.innerHTML = empty(
                '这里还很安静，等着你们放进新的回忆。'
            );

            return;

        }


        // ==================== 我们的历史 ====================

        if (config.kind === 'timeline') {

            target.innerHTML = `

                <div class="timeline">

                    ${[...list]

                        .sort(
                            (a, b) =>
                                (a.date || '')
                                    .localeCompare(b.date || '')
                        )

                        .map(x => `

                            <article class="timeline-item">

                                <time>
                                    ${esc(x.date || '')}
                                </time>

                                <h3>
                                    ${esc(x.title)}
                                </h3>

                                <p>
                                    ${esc(x.text)}
                                </p>

                                ${
                                    x.photo

                                        ? `
                                            <img
                                                src="${esc(x.photo)}"
                                                alt="${esc(x.title)}"
                                                style="
                                                    max-width:100%;
                                                    max-height:240px;
                                                    border-radius:10px;
                                                    margin-top:10px;
                                                "
                                            >
                                        `

                                        : ''
                                }


                                <div
                                    style="
                                        display:flex;
                                        justify-content:flex-end;
                                        gap:8px;
                                        margin-top:10px;
                                        flex-wrap:wrap;
                                    "
                                >

                                    <button
                                        type="button"
                                        class="btn"
                                        data-edit="${esc(x.id)}"
                                    >
                                        ✎ 编辑
                                    </button>


                                    <button
                                        type="button"
                                        class="btn secondary"
                                        data-delete="${esc(x.id)}"
                                    >
                                        删除
                                    </button>

                                </div>

                            </article>

                        `)

                        .join('')

                    }

                </div>

            `;

        }


        // ==================== 电影小屋旧版兼容 ====================

        else if (config.kind === 'movie') {

            target.innerHTML = list.map(x => {

                const rating = Math.max(
                    1,
                    Math.min(
                        5,
                        Math.round(Number(x.rating) || 5)
                    )
                );

                return `

                    <article class="movie-card">

                        <div class="movie-poster">
                            🎞️
                        </div>

                        <div class="movie-info">

                            <time>
                                ${esc(x.date || '')}
                            </time>

                            <h3>
                                ${esc(x.title)}
                            </h3>

                            <div class="stars">
                                ${'★'.repeat(rating)}
                                ${'☆'.repeat(5 - rating)}
                            </div>

                            <p>
                                ${esc(x.text)}
                            </p>

                            <button
                                class="btn secondary"
                                type="button"
                                data-delete="${esc(x.id)}"
                            >
                                删除
                            </button>

                        </div>

                    </article>

                `;

            }).join('');

        }


        // ==================== 日常及回忆宝箱 ====================

        else {

            target.innerHTML = `

                <div class="cards">

                    ${list.map(x => `

                        <article class="memory-card">

                            ${
                                x.photo

                                    ? `
                                        <img
                                            src="${esc(x.photo)}"
                                            alt="${esc(x.title)}"
                                        >
                                    `

                                    : `
                                        <div
                                            style="
                                                height:145px;
                                                display:grid;
                                                place-items:center;
                                                background:linear-gradient(
                                                    135deg,
                                                    #e5edda,
                                                    #f4dfc1
                                                );
                                                font-size:44px;
                                            "
                                        >
                                            ${type === 'treasure' ? '🎁' : '🌼'}
                                        </div>
                                    `
                            }


                            <div class="card-body">

                                <time>
                                    ${esc(x.date || '')}
                                </time>

                                <h3>
                                    ${esc(x.title)}
                                </h3>

                                <p>
                                    ${esc(x.text)}
                                </p>


                                ${
                                    x.tag

                                        ? `
                                            <span class="tag">
                                                ${esc(x.tag)}
                                            </span>
                                        `

                                        : ''
                                }


                                <div
                                    style="
                                        text-align:right;
                                        margin-top:10px;
                                    "
                                >

                                    <button
                                        class="btn secondary"
                                        type="button"
                                        data-delete="${esc(x.id)}"
                                    >
                                        删除
                                    </button>

                                </div>

                            </div>

                        </article>

                    `).join('')}

                </div>

            `;

        }

    }


    // ==================== 编辑和删除事件 ====================

    target.addEventListener(
        'click',

        async e => {

            const b = e.target.closest('button');

            if (!b || busy) {
                return;
            }


            // 编辑历史

            if (b.dataset.edit !== undefined) {

                startEdit(b.dataset.edit);

                return;

            }


            // 删除记录

            if (
                b.dataset.delete === undefined ||
                !confirm('确定删除这条记录吗？')
            ) {
                return;
            }

            setBusy(true);

            try {

                await cloud(
                    type,
                    'delete',
                    null,
                    b.dataset.delete
                );


                // 如果删除了正在编辑的记录，关闭表单

                if (editingId === b.dataset.delete) {

                    resetForm();

                    panel.classList.remove('open');

                }


                list = await cloud(type);

                render();

            } catch (err) {

                fail(err);

            } finally {

                setBusy(false);

            }

        }

    );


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


        // 编辑时使用原编号；添加时生成新编号

        const id = editingId ||

            (
                crypto.randomUUID
                    ? crypto.randomUUID()
                    : String(Date.now())
            );


        // 判断是添加还是编辑

        const operation = editingId
            ? 'edit'
            : 'add';


        const item = {

            id,

            date: fd.get('date'),

            title,

            text: String(
                fd.get('text') || ''
            ).trim()

        };


        setBusy(true);

        try {


            // ==================== 处理照片 ====================

            const file = fd.get('photo');

            if (file && file.size) {

                item.photo = await readMemoryPhoto(file);

            } else if (operation === 'add') {

                item.photo = '';

            }

            // 编辑时如果没有选择新照片，
            // 不传 photo 字段，保留原来的照片。


            // 日常分类

            if (type === 'daily') {

                item.tag = String(
                    fd.get('tag') || ''
                ).trim();

            }


            // 电影评分

            if (type === 'cinema') {

                item.rating = fd.get('rating');

            }


            // ==================== 保存到数据库 ====================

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

                list = await cloud(type);

                render();

            } catch (refreshError) {

                alert(
                    '记录已保存，但刷新列表失败，请重新加载页面。'
                );

            }

        } catch (err) {

            fail(err);

        } finally {

            setBusy(false);

        }

    };


    render();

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
            >
                ＋ 添加愿望
            </button>

        </div>


        <section
            class="form-panel"
            id="form-panel"
        >

            <form id="wish-form">


                <div class="field">

                    <label>愿望名称</label>

                    <input
                        name="title"
                        required
                        placeholder="例如：一起去看极光"
                    >

                </div>


                <div class="field">

                    <label>小小计划</label>

                    <textarea
                        name="text"
                        placeholder="想什么时候去？想做些什么？"
                    ></textarea>

                </div>


                <div class="form-actions">

                    <button
                        type="button"
                        class="btn secondary"
                        id="cancel-btn"
                    >
                        取消
                    </button>

                    <button class="btn">
                        保存愿望 ♥
                    </button>

                </div>

            </form>

        </section>


        <div
            class="wish-list"
            id="wish-list"
        ></div>

    `;


    const panel =
        document.getElementById('form-panel');


    document.getElementById('add-btn').onclick = () => {

        panel.classList.toggle('open');

    };


    document.getElementById('cancel-btn').onclick = () => {

        panel.classList.remove('open');

    };


    // ==================== 渲染愿望 ====================

    function render() {

        const el =
            document.getElementById('wish-list');


        el.innerHTML = list.length

            ? list.map(x => `

                <div class="wish ${x.done ? 'done' : ''}">

                    <input
                        type="checkbox"
                        data-check="${esc(x.id)}"
                        ${x.done ? 'checked' : ''}
                    >

                    <label>

                        ${esc(x.title)}

                        <small>
                            ${esc(x.text || '')}
                        </small>

                    </label>

                    <button
                        class="btn secondary"
                        data-del="${esc(x.id)}"
                    >
                        删除
                    </button>

                </div>

            `).join('')

            : empty(
                '未来还有很多空白，等着你们一起填满。'
            );


        // 标记愿望完成状态

        el.querySelectorAll('[data-check]')
            .forEach(c => c.onchange = async () => {

                try {

                    await cloud(
                        'future',
                        'toggle',
                        {
                            done: c.checked
                        },
                        c.dataset.check
                    );

                    list = await cloud('future');

                } catch (e) {

                    fail(e);

                }

                render();

            });


        // 删除愿望

        el.querySelectorAll('[data-del]')
            .forEach(b => b.onclick = async () => {

                if (!confirm('确定删除这个愿望吗？')) {
                    return;
                }

                try {

                    await cloud(
                        'future',
                        'delete',
                        null,
                        b.dataset.del
                    );

                    list = await cloud('future');

                    render();

                } catch (e) {

                    fail(e);

                }

            });

    }


    // ==================== 添加愿望 ====================

    document.getElementById('wish-form').onsubmit =
        async e => {

            e.preventDefault();

            const form = e.currentTarget;

            const fd = new FormData(form);

            try {

                await cloud(

                    'future',

                    'add',

                    {
                        id: crypto.randomUUID(),

                        title: fd.get('title').trim(),

                        text: fd.get('text').trim(),

                        done: false
                    }

                );

                list = await cloud('future');

            } catch (err) {

                fail(err);

                return;

            }

            form.reset();

            panel.classList.remove('open');

            render();

        };


    render();

}