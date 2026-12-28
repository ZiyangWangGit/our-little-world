(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const form = $('movie-form'), dialog = $('movie-dialog');
  const endpoint = '/api/memories';

  let editing = null, rating = 5, photos = [], photosChanged = false, busy = false;
  let allMovies = [];

  // 年份筛选
  const yearFilter = document.createElement('select');

  yearFilter.id = 'movie-year-filter';
  yearFilter.setAttribute('aria-label', '按年份筛选影视');
  yearFilter.add(new Option('全部年份', 'all'));

  const addMovieButton = $('add-movie');
  const movieActions = document.createElement('div');

  movieActions.className = 'cinema-year-actions';

  addMovieButton.parentNode.insertBefore(movieActions, addMovieButton);
  movieActions.append(yearFilter, addMovieButton);

  // 年份筛选框样式
  const filterStyles = document.createElement('style');

  filterStyles.textContent = `
    .cinema-year-actions {
      display: flex;
      align-items: stretch;
      justify-content: flex-end;
      gap: 12px;
      flex-shrink: 0;
    }

    #movie-year-filter {
      box-sizing: border-box;
      width: 124px;
      min-width: 112px;
      min-height: 44px;
      padding: 0 12px;
      border: 1px solid #d9cfb6;
      border-radius: 12px;
      background-color: #fcf9ef;
      color: #5b523f;
      font: inherit;
      cursor: pointer;
    }

    #movie-year-filter:focus-visible {
      outline: 2px solid #809b68;
      outline-offset: 2px;
    }

    @media (max-width: 480px) {
      .cinema-year-actions {
        gap: 8px;
        flex-shrink: 1;
      }

      #movie-year-filter {
        width: 104px;
        min-width: 0;
        padding: 0 8px;
      }
    }
  `;

  document.head.appendChild(filterStyles);

  // 获取影视记录的年份
  const movieYear = movie => {
    const match = String(movie.date || '').match(/^\d{4}(?=-|$)/);
    return match ? match[0] : '';
  };

  // 自动更新年份选项
  function updateYearOptions() {
    const selected = yearFilter.value;

    const years = [...new Set(
      allMovies.map(movieYear).filter(Boolean)
    )].sort((a, b) => Number(b) - Number(a));

    yearFilter.replaceChildren(
      new Option('全部年份', 'all')
    );

    years.forEach(year => {
      yearFilter.add(new Option(year + '年', year));
    });

    yearFilter.value = years.includes(selected)
      ? selected
      : 'all';
  }

  yearFilter.addEventListener('change', renderMovies);

  const esc = (s = '') => String(s).replace(
    /[&<>"']/g,
    c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c])
  );

  const stars = value => Math.max(
    1,
    Math.min(5, Math.round(Number(value) || 5))
  );

  const localDate = () => {
    const d = new Date();

    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')
    ].join('-');
  };

  async function request(query = '', body) {
    const response = await fetch(
      endpoint + query,
      body ? {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      } : {
        cache: 'no-store'
      }
    );

    if (response.redirected || response.status === 401) {
      location.href = '/login';
      throw new Error('请重新登录');
    }

    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error(
        response.status === 413
          ? '图片太大，请减少照片数量。'
          : '服务器返回异常，请检查 API 或部署日志。'
      );
    }

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || '操作失败');
    }

    return result;
  }

  const imageUrl = (id, i) =>
    endpoint +
    '?type=cinema&id=' +
    encodeURIComponent(id) +
    '&image=' + i;

  // 加载全部影视记录
  async function load() {
    $('list-status').textContent = '正在加载电影……';

    try {
      const list = await request('?type=cinema&view=summary');

      // 按观影日期从新到旧排序
      allMovies = list.slice().sort(
        (a, b) => (b.date || '').localeCompare(a.date || '')
      );

      updateYearOptions();
      renderMovies();

    } catch (e) {
      $('list-status').textContent = e.message;
    }
  }

  // 根据年份筛选并展示影视记录
  function renderMovies() {
    const selectedYear = yearFilter.value;

    const list = selectedYear === 'all'
      ? allMovies
      : allMovies.filter(m => movieYear(m) === selectedYear);

    $('movie-count').textContent = list.length + ' 部';

    $('list-status').textContent = list.length
      ? ''
      : selectedYear === 'all'
        ? '🍿 还没有观影记录，添加第一部电影吧。'
        : '这一年还没有观影记录。';

    $('movie-list').innerHTML = list.map(m => {
      const n = Math.min(6, Number(m.photoCount) || 0);
      const r = stars(m.rating);

      return `
        <article class="cinema-card">

          <div class="cinema-cover">

            ${n ? `
              <button
                type="button"
                class="cover-button"
                data-image="${esc(imageUrl(m.id, 0))}"
                aria-label="查看封面"
              >
                <img
                  loading="lazy"
                  src="${esc(imageUrl(m.id, 0))}"
                  alt="${esc(m.title)}"
                >
              </button>
            ` : `
              <div class="cover-placeholder">🎞️</div>
            `}

            <details class="movie-menu">
              <summary aria-label="电影操作">•••</summary>

              <div>
                <button
                  type="button"
                  data-edit="${esc(m.id)}"
                >
                  ✎ 编辑
                </button>

                <button
                  type="button"
                  data-delete="${esc(m.id)}"
                >
                  删除
                </button>
              </div>
            </details>

          </div>

          <div class="cinema-card-body">

            <time>${esc(m.date || '未填写日期')}</time>

            <h3>${esc(m.title)}</h3>

            <div class="card-stars" aria-label="${r} 星">
              ${'★'.repeat(r)}
              <span>${'★'.repeat(5 - r)}</span>
            </div>

            <p>${esc(m.text || '')}</p>

            ${n > 1 ? `
              <div class="card-thumbs">
                ${Array.from(
                  { length: n - 1 },
                  (_, i) => `
                    <button
                      type="button"
                      data-image="${esc(imageUrl(m.id, i + 1))}"
                      aria-label="查看照片 ${i + 2}"
                    >
                      <img
                        loading="lazy"
                        src="${esc(imageUrl(m.id, i + 1))}"
                        alt="照片 ${i + 2}"
                      >
                    </button>
                  `
                ).join('')}
              </div>
            ` : ''}

          </div>

        </article>
      `;

    }).join('');
  }

  // 查看图片、编辑及删除
  $('movie-list').addEventListener('click', async e => {
    const b = e.target.closest('button');

    if (!b) return;

    if (b.dataset.image) {
      const article = b.closest('article');

      const group = [
        ...article.querySelectorAll('[data-image]')
      ];

      return MemoryGallery.open(
        group.map(photo => photo.dataset.image),
        group.indexOf(b),
        article.querySelector('h3')?.textContent.trim()
      );
    }

    if (b.dataset.edit) {
      b.closest('details').open = false;

      if (busy) return;

      busy = true;

      try {
        showForm(
          await request(
            '?type=cinema&id=' +
            encodeURIComponent(b.dataset.edit)
          )
        );

      } catch (e) {
        alert(e.message);

      } finally {
        busy = false;
        paintPhotos();
      }
    }

    if (b.dataset.delete) {
      b.closest('details').open = false;

      if (busy || !confirm('确定删除这部电影记录吗？')) {
        return;
      }

      busy = true;

      try {
        await request('', {
          type: 'cinema',
          action: 'delete',
          id: b.dataset.delete
        });

        await load();

      } catch (e) {
        alert(e.message);

      } finally {
        busy = false;
      }
    }
  });

  // 点击菜单外部时关闭菜单
  document.addEventListener('click', e => {
    document.querySelectorAll('.movie-menu[open]').forEach(menu => {
      if (!menu.contains(e.target)) {
        menu.open = false;
      }
    });
  });

  // 星级评分
  function paintStars() {
    $('star-picker').querySelectorAll('[data-star]').forEach(b => {
      b.classList.toggle(
        'selected',
        Number(b.dataset.star) <= rating
      );

      b.setAttribute(
        'aria-pressed',
        String(Number(b.dataset.star) === rating)
      );
    });

    $('star-value').textContent = rating + ' / 5';
  }

  $('star-picker').onclick = e => {
    const b = e.target.closest('[data-star]');

    if (b) {
      rating = Number(b.dataset.star);
      paintStars();
    }
  };

  // 更新照片数量
  function updatePhotoCount() {
    $('photo-count').textContent = photos.length + ' / 6';

    $('choose-photos').disabled =
      busy || photos.length >= 6;
  }

  let photoSorter;

  // 图片预览及排序
  function paintPhotos() {
    photoSorter?.destroy();

    photoSorter = MemoryGallery.mountSorter(
      $('photo-preview'),
      {
        photos,
        disabled: busy,

        onChange(next) {
          photos = next;
          photosChanged = true;

          updatePhotoCount();
        }
      }
    );

    updatePhotoCount();
  }

  // 新增及编辑表单
  function showForm(movie) {
    form.reset();

    editing = movie?.id || null;
    rating = stars(movie?.rating ?? 5);

    photos = Array.isArray(movie?.photos)
      ? movie.photos.slice(0, 6)
      : [];

    photosChanged = !editing;

    form.elements.title.value = movie?.title || '';

    form.elements.date.value =
      movie?.date || localDate();

    form.elements.text.value = movie?.text || '';

    $('form-title').textContent =
      editing ? '编辑电影' : '添加电影';

    $('form-status').textContent = '';

    paintStars();
    paintPhotos();

    dialog.showModal();
  }

  $('add-movie').onclick = () => {
    if (!busy) showForm();
  };

  function closeForm() {
    if (!busy) dialog.close();
  }

  $('cancel-form').onclick = closeForm;
  $('close-form').onclick = closeForm;

  dialog.addEventListener('cancel', e => {
    if (busy) e.preventDefault();
  });

  $('choose-photos').onclick = () => {
    $('photo-input').click();
  };

  // 图片压缩
  async function compress(file) {
    if (![
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif'
    ].includes(file.type)) {
      throw new Error(
        '请选择 PNG、JPEG、WebP 或 GIF 图片。'
      );
    }

    if (file.size > 20 * 1024 * 1024) {
      throw new Error('单张原始图片不能超过 20MB。');
    }

    const url = URL.createObjectURL(file);

    try {
      const img = new Image();

      img.src = url;

      await img.decode();

      let scale = Math.min(
        1,
        1280 / Math.max(
          img.naturalWidth,
          img.naturalHeight
        )
      );

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('无法处理图片。');
      }

      for (let i = 0; i < 8; i++) {

        canvas.width = Math.max(
          1,
          Math.round(img.naturalWidth * scale)
        );

        canvas.height = Math.max(
          1,
          Math.round(img.naturalHeight * scale)
        );

        ctx.fillStyle = '#fff';

        ctx.fillRect(
          0,
          0,
          canvas.width,
          canvas.height
        );

        ctx.drawImage(
          img,
          0,
          0,
          canvas.width,
          canvas.height
        );

        const data = canvas.toDataURL(
          'image/jpeg',
          0.78
        );

        if (data.length <= 450000) {
          return data;
        }

        scale *= 0.78;
      }

      throw new Error('这张图片无法压缩到合适大小。');

    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // 加载状态
  function setBusy(value) {
    busy = value;

    $('save-movie').disabled = value;
    $('cancel-form').disabled = value;
    $('close-form').disabled = value;

    paintPhotos();
  }

  // 上传图片
  $('photo-input').onchange = async e => {
    const files = Array.from(e.target.files);

    e.target.value = '';

    if (!files.length || busy) return;

    if (photos.length + files.length > 6) {
      $('form-status').textContent =
        '每部电影最多添加六张照片。';

      return;
    }

    setBusy(true);

    $('form-status').textContent =
      '正在处理照片……';

    try {
      const next = [];

      for (const file of files) {
        next.push(await compress(file));
      }

      if (
        [...photos, ...next].reduce(
          (n, p) => n + p.length,
          0
        ) > 3500000
      ) {
        throw new Error(
          '照片总大小超过限制，请先移除较大的旧照片。'
        );
      }

      photos.push(...next);
      photosChanged = true;

      $('form-status').textContent = '';

    } catch (err) {
      $('form-status').textContent = err.message;

    } finally {
      setBusy(false);
    }
  };

  // 保存影视记录
  form.onsubmit = async e => {
    e.preventDefault();

    if (busy) return;

    const title = form.elements.title.value.trim();

    if (!title) {
      $('form-status').textContent = '请输入电影名称。';
      return;
    }

    const id = editing || crypto.randomUUID();

    const item = {
      id,
      title,
      date: form.elements.date.value,
      text: form.elements.text.value.trim(),
      rating
    };

    if (photosChanged) {
      item.photos = photos;
    }

    setBusy(true);

    $('form-status').textContent = '正在保存……';

    try {
      await request('', {
        type: 'cinema',
        action: editing ? 'edit' : 'add',
        item,
        id
      });

      dialog.close();

      await load();

    } catch (err) {
      $('form-status').textContent = err.message;

    } finally {
      setBusy(false);
    }
  };

  // 初始化页面
  load();

})();