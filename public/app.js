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


// ==================== 云端数据库 ====================

async function cloud(type, action, item, id) {

    const response = await fetch(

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


    if (
        response.redirected ||
        response.status === 401
    ) {

        location.href = '/login';

        throw Error('请重新登录');

    }


    if (
        !response.headers
            .get('content-type')
            ?.includes('application/json')
    ) {

        throw Error('服务器返回异常，请检查 API 或重新登录。');

    }


    const data = await response.json();

    if (!response.ok) {

        throw Error(
            data.error || '数据库操作失败'
        );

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
        e.message || '操作失败，请重试'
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


function newMemoryId() {

    return crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now());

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

            <h1>
                ${icon || '♡'} ${title}
            </h1>

            <p>
                ${desc}
            </p>

        </section>

    `;

}


// ==================== 图片显示 ====================

function imageMarkup(src, alt) {

    return src

        ? `<img src="${esc(src)}" alt="${esc(alt)}">`

        : `<div class="photo-placeholder">🌷</div>`;

}


// ==================== 空白页面 ====================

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


// ==================== 上传照片 ====================

function readMemoryPhoto(file) {

    if (file.size > 2 * 1024 * 1024) {

        throw Error('图片请控制在 2MB 以内。');

    }

    const supportedTypes = [
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/gif'
    ];

    if (!supportedTypes.includes(file.type)) {

        throw Error('请选择 PNG、JPEG、WebP 或 GIF 图片。');

    }

    return new Promise((resolve, reject) => {

        const reader = new FileReader();

        reader.onload = () => {

            resolve(reader.result);

        };

        reader.onerror = () => {

            reject(Error('图片读取失败，请重新选择。'));

        };

        reader.readAsDataURL(file);

    });

}


// ==================== 页面配置 ====================

async function setupPage(type) {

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

    const supportsPhoto = [

        'daily',
        'history',
        'treasure'

    ].includes(type);


    // ==================== 加载记录 ====================

    let list;

    try {

        list = await cloud(type);

    } catch (e) {

        fail(e);

        return;

    }


    let editingId = null;

    let busy = false;


    // ==================== 页面 HTML ====================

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

            <h3
                id="entry-form-title"
                style="margin:0 0 16px;font-size:16px"
            >
                ${config.add}
            </h3>


            <form id="entry-form">

                <div class="form-grid">


                    <!-- 日期 -->

                    <div class="field">

                        <label>日期</label>

                        <input
                            type="date"
                            name="date"
                            value="${localDate()}"
                        >

                    </div>


                    <!-- 标题 -->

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


                    <!-- 备注 -->

                    <div class="field full">

                        <label>故事 / 备注</label>

                        <textarea
                            name="text"
                            maxlength="50000"
                            placeholder="写下当时发生了什么、你的感受……"
                        ></textarea>

                    </div>


                    <!-- 日常分类 -->

                    ${type === 'daily' ? `

                        <div class="field">

                            <label>分类</label>

                            <input
                                name="tag"
                                placeholder="例如：约会、旅行、生活"
                            >

                        </div>

                    ` : ''}


                    <!-- 电影评分 -->

                    ${type === 'cinema' ? `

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

                    ` : ''}


                    <!-- 上传照片 -->

                    ${supportsPhoto ? `

                        <div class="field full">

                            <label>
                                添加或更换照片（可选）
                            </label>

                            <input
                                type="file"
                                name="photo"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                            >

                            <span class="hint">

                                支持 PNG、JPEG、WebP、GIF，
                                图片大小不超过 2MB。

                            </span>

                        </div>


                        <!-- 原来照片预览 -->

                        <div
                            class="field full"
                            id="current-photo-panel"
                            hidden
                            style="display:none"
                        >

                            <label>当前照片</label>

                            <img
                                id="current-photo"
                                alt="当前记录照片"
                                style="
                                    max-width:100%;
                                    max-height:180px;
                                    object-fit:contain;
                                    align-self:flex-start;
                                    border-radius:9px;
                                "
                            >

                            <span class="hint">

                                不选择新照片，将保留原来的照片。

                            </span>

                        </div>

                    ` : ''}


                </div>


                <!-- 表单按钮 -->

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


    // ==================== 获取元素 ====================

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

    const photoPanel =
        document.getElementById('current-photo-panel');

    const currentPhoto =
        document.getElementById('current-photo');

    const target =
        document.getElementById('entries');


    // ==================== 显示原照片 ====================

    function showCurrentPhoto(photo) {

        if (!photoPanel || !currentPhoto) {
            return;
        }

        photoPanel.hidden = !photo;

        photoPanel.style.display =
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

        formTitle.textContent =
            config.add;

        saveBtn.textContent =
            '保存这段回忆 ♥';

        showCurrentPhoto('');

    }


    // ==================== 防止重复操作 ====================

    function setBusy(value) {

        busy = value;

        addBtn.disabled = value;

        cancelBtn.disabled = value;

        saveBtn.disabled = value;

        target.querySelectorAll(
            '[data-edit], [data-delete]'
        ).forEach(b => {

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


    // ==================== 通用编辑功能 ====================

    function startEdit(id) {

        if (busy) {
            return;
        }

        const record = list.find(

            x => String(x.id) === id

        );

        if (!record) {
            return;
        }

        resetForm();


        // 使用原来的记录 ID

        editingId = String(record.id);


        // 填入原来的日期

        form.elements.namedItem('date').value =

            String(record.date || '').slice(0, 10);


        // 填入原来的标题

        form.elements.namedItem('title').value =

            record.title || '';


        // 填入原来的备注

        form.elements.namedItem('text').value =

            record.text || '';


        // 日常分类

        if (type === 'daily') {

            form.elements.namedItem('tag').value =

                record.tag || '';

        }


        // 电影评分

        if (type === 'cinema') {

            form.elements.namedItem('rating').value =

                String(
                    Math.max(
                        1,
                        Math.min(
                            5,
                            Math.round(Number(record.rating) || 5)
                        )
                    )
                );

        }


        // 显示原来的照片

        showCurrentPhoto(record.photo || '');


        // 更换表单标题及按钮

        formTitle.textContent =
            config.edit;

        saveBtn.textContent =
            '保存修改 ♥';


        // 打开编辑表单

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


    // ==================== 编辑和删除按钮 ====================

    function recordButtons(id) {

        return `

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


    // ==================== 渲染页面 ====================

    function render() {

        document.getElementById(
            'entry-count'
        ).textContent = '(' + list.length + ')';


        if (!list.length) {

            target.innerHTML = empty(

                '这里还很安静，等着你们放进新的回忆。'

            );

            return;

        }


        // ==================== 历史时间线 ====================

        if (config.kind === 'timeline') {

            target.innerHTML = `

                <div class="timeline">

                    ${[...list]

                        .sort(
                            (a, b) =>
                                (a.date || '').localeCompare(
                                    b.date || ''
                                )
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

                                    ${esc(x.text || '')}

                                </p>


                                ${x.photo ? `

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

                                ` : ''}


                                ${recordButtons(x.id)}

                            </article>

                        `).join('')

                    }

                </div>

            `;

        }


        // ==================== 旧版电影页面兼容 ====================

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
                                ${esc(x.text || '')}
                            </p>

                            ${recordButtons(x.id)}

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


                            ${x.photo ? `

                                <img
                                    src="${esc(x.photo)}"
                                    alt="${esc(x.title)}"
                                >

                            ` : `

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

                                    ${type === 'treasure'
                                        ? '🎁'
                                        : '🌼'}

                                </div>

                            `}


                            <div class="card-body">

                                <time>
                                    ${esc(x.date || '')}
                                </time>

                                <h3>
                                    ${esc(x.title)}
                                </h3>

                                <p>
                                    ${esc(x.text || '')}
                                </p>


                                ${x.tag ? `

                                    <span class="tag">

                                        ${esc(x.tag)}

                                    </span>

                                ` : ''}


                                ${recordButtons(x.id)}

                            </div>

                        </article>

                    `).join('')}

                </div>

            `;

        }

    }


    // ==================== 编辑及删除事件 ====================

    target.addEventListener('click', async e => {

        const button = e.target.closest('button');

        if (!button || busy) {
            return;
        }


        // 编辑记录

        if (button.dataset.edit !== undefined) {

            startEdit(button.dataset.edit);

            return;

        }


        // 删除记录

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


            // 如果删除的是正在编辑的记录

            if (editingId === button.dataset.delete) {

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


        // 编辑时使用原来的 ID

        const id = editingId || newMemoryId();


        // 判断当前操作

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


            // ==================== 照片处理 ====================

            const file = fd.get('photo');

            if (file && file.size) {

                item.photo =
                    await readMemoryPhoto(file);

            } else if (operation === 'add') {

                item.photo = '';

            }

            // 编辑时没有选择新照片，
            // 不传 photo，保留数据库中的原照片。


            // ==================== 日常分类 ====================

            if (type === 'daily') {

                item.tag = String(
                    fd.get('tag') || ''
                ).trim();

            }


            // ==================== 电影评分 ====================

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


    let editingId = null;

    let busy = false;


    // ==================== 未来车站页面 ====================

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


        <section
            class="form-panel"
            id="form-panel"
        >

            <h3
                id="wish-form-title"
                style="margin:0 0 16px;font-size:16px"
            >
                添加愿望
            </h3>


            <form id="wish-form">


                <!-- 愿望名称 -->

                <div class="field">

                    <label>愿望名称</label>

                    <input
                        name="title"
                        maxlength="500"
                        required
                        placeholder="例如：一起去看极光"
                    >

                </div>


                <!-- 愿望计划 -->

                <div class="field">

                    <label>小小计划</label>

                    <textarea
                        name="text"
                        maxlength="50000"
                        placeholder="想什么时候去？想做些什么？"
                    ></textarea>

                </div>


                <!-- 保存及取消 -->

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
                        id="save-wish"
                        type="submit"
                    >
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


    // ==================== 获取页面元素 ====================

    const panel =
        document.getElementById('form-panel');

    const form =
        document.getElementById('wish-form');

    const addBtn =
        document.getElementById('add-btn');

    const cancelBtn =
        document.getElementById('cancel-btn');

    const saveBtn =
        document.getElementById('save-wish');

    const formTitle =
        document.getElementById('wish-form-title');

    const target =
        document.getElementById('wish-list');


    // ==================== 重置愿望表单 ====================

    function resetForm() {

        editingId = null;

        form.reset();

        formTitle.textContent =
            '添加愿望';

        saveBtn.textContent =
            '保存愿望 ♥';

    }


    // ==================== 防止重复操作 ====================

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


    // ==================== 取消编辑 ====================

    cancelBtn.onclick = () => {

        if (busy) {
            return;
        }

        resetForm();

        panel.classList.remove('open');

    };


    // ==================== 编辑愿望 ====================

    function startEdit(id) {

        if (busy) {
            return;
        }

        const record = list.find(

            x => String(x.id) === id

        );

        if (!record) {
            return;
        }

        resetForm();


        // 保留愿望原来的编号

        editingId = String(record.id);


        // 自动填写愿望名称

        form.elements.namedItem('title').value =

            record.title || '';


        // 自动填写小小计划

        form.elements.namedItem('text').value =

            record.text || '';


        // 修改标题及按钮

        formTitle.textContent =
            '编辑愿望';

        saveBtn.textContent =
            '保存修改 ♥';


        // 打开表单

        panel.classList.add('open');

        panel.scrollIntoView({

            behavior: 'smooth',

            block: 'start'

        });

        form.elements.namedItem('title').focus({
            preventScroll: true
        });

    }


    // ==================== 渲染愿望列表 ====================

    function render() {

        if (!list.length) {

            target.innerHTML = empty(

                '未来还有很多空白，等着你们一起填满。'

            );

            return;

        }

        target.innerHTML = list.map(x => `

            <div
                class="wish ${x.done ? 'done' : ''}"
                style="flex-wrap:wrap"
            >


                <input
                    type="checkbox"
                    id="wish-${esc(x.id)}"
                    data-check="${esc(x.id)}"
                    ${x.done ? 'checked' : ''}
                >


                <label
                    for="wish-${esc(x.id)}"
                    style="min-width:0;overflow-wrap:anywhere"
                >

                    ${esc(x.title)}

                    <small>
                        ${esc(x.text || '')}
                    </small>

                </label>


                <div
                    style="
                        display:flex;
                        gap:6px;
                        flex-wrap:wrap;
                        margin-left:auto;
                    "
                >

                    <button
                        class="btn"
                        type="button"
                        data-edit="${esc(x.id)}"
                    >
                        ✎ 编辑
                    </button>

                    <button
                        class="btn secondary"
                        type="button"
                        data-del="${esc(x.id)}"
                    >
                        删除
                    </button>

                </div>


            </div>

        `).join('');

    }


    // ==================== 编辑及删除愿望 ====================

    target.addEventListener('click', async e => {

        const button = e.target.closest('button');

        if (!button || busy) {
            return;
        }


        // 编辑愿望

        if (button.dataset.edit !== undefined) {

            startEdit(button.dataset.edit);

            return;

        }


        // 删除愿望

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

        const id = checkbox.dataset.check;

        setBusy(true);

        try {

            await cloud(

                'future',

                'toggle',

                {
                    done: checked
                },

                id

            );

            const record = list.find(
                x => String(x.id) === id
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


        const id = editingId || newMemoryId();

        const operation = editingId

            ? 'edit'

            : 'add';


        const item = {

            id,

            title,

            text: String(
                fd.get('text') || ''
            ).trim()

        };


        // 新愿望默认为未完成

        if (operation === 'add') {

            item.done = false;

        }

        // 编辑时不发送 done，
        // 后端会保留原来的完成状态。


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
                    '愿望已保存，但刷新列表失败，请重新加载页面。'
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