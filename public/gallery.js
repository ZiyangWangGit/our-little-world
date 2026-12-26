/* Our Little World — independent photo viewer and ordering module */
(() => {
  'use strict';
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (cls, text, label, fn) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', fn);
    return b;
  };
  function valid(src) {
    if (typeof src !== 'string' || !src) return false;
    if (/^data:image\/(jpeg|png|gif|webp);base64,[a-z0-9+/=]+$/i.test(src)) return true;
    try {
      const url = new URL(src, location.href);
      return ['http:', 'https:'].includes(url.protocol) && url.origin === location.origin;
    } catch { return false; }
  }

  let viewer, image, count, previous, next, thumbs, heading, active = [], index = 0, gesture;
  function renderViewer() {
    if (!active.length) return;
    image.src = active[index];
    image.alt = '照片 ' + (index + 1);
    count.textContent = (index + 1) + ' / ' + active.length;
    previous.disabled = next.disabled = active.length < 2;
    thumbs.querySelectorAll('button').forEach((b, i) => {
      b.classList.toggle('mg-selected', i === index);
      b.setAttribute('aria-current', i === index ? 'true' : 'false');
      if (i === index) b.scrollIntoView({block:'nearest', inline:'nearest'});
    });
  }
  function move(delta) {
    if (active.length < 2) return;
    index = (index + delta + active.length) % active.length;
    renderViewer();
  }
  function createViewer() {
    viewer = el('dialog', 'mg-viewer');
    viewer.setAttribute('aria-label', '照片浏览器');
    const top = el('div','mg-top');
    heading = el('span','mg-heading','照片');
    count = el('span','mg-count');
    count.setAttribute('aria-live','polite');
    top.append(heading, count, button('mg-control','×','关闭照片',()=>viewer.close()));
    const stage = el('div','mg-stage');
    image = el('img','mg-image');
    image.draggable = false;
    previous = button('mg-control mg-prev','‹','上一张',()=>move(-1));
    next = button('mg-control mg-next','›','下一张',()=>move(1));
    stage.append(image, previous, next);
    thumbs = el('div','mg-thumbs');
    viewer.append(top, stage, thumbs);
    document.body.append(viewer);
    viewer.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); e.stopPropagation(); move(e.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    stage.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
      gesture = {id:e.pointerId,x:e.clientX,y:e.clientY};
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointerup', e => {
      if (!gesture || e.pointerId !== gesture.id) return;
      const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
      gesture = null;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)*1.2) move(dx < 0 ? 1 : -1);
    });
    stage.addEventListener('pointercancel', () => {gesture = null;});
    viewer.addEventListener('close', () => {
      if (viewer.open) return;
      active = []; thumbs.replaceChildren(); image.removeAttribute('src'); gesture = null;
    });
    viewer.addEventListener('click', e => {
      if (e.target !== viewer) return;
      const r = viewer.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) viewer.close();
    });
  }
  function open(photos, start = 0, title = '照片') {
    const sources = Array.isArray(photos) ? photos : [];
    const requested = Math.max(0,Math.floor(Number(start)||0));
    const chosen = sources[requested];
    const normalized = sources.filter(valid);
    if (!normalized.length) return false;
    if (!viewer) createViewer();
    active = normalized;
    index = valid(chosen) ? sources.slice(0, requested).filter(valid).length : 0;
    heading.textContent = title || '照片';
    thumbs.replaceChildren(...active.map((src,i) => {
      const b = button('', '', '查看照片 ' + (i+1), () => {index=i;renderViewer();});
      const img = el('img'); img.src=src; img.alt=''; b.append(img); return b;
    }));
    if (!viewer.open) viewer.showModal();
    renderViewer(); return true;
  }

  // The caller owns the array. onChange receives a new array in the chosen order.
  // Rendering again or destroying the sorter does not save or delete any database data.
  function mountSorter(container, options = {}) {
    if (!(container instanceof HTMLElement)) throw new TypeError('需要一个照片预览容器');
    let items = Array.isArray(options.photos) ? options.photos.filter(valid) : [];
    let disabled = Boolean(options.disabled), drag = null, destroyed = false;
    const root = el('div','mg-sorter');
    const status = el('div','mg-sort-status');
    status.setAttribute('aria-live','polite');
    const list = el('div','mg-sort-list');
    root.append(status,list); container.replaceChildren(root);

    function clearDrag() {
      if (!drag) return;
      const {handle,id} = drag; drag=null;
      if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
      list.querySelectorAll('.mg-dragging,.mg-drop').forEach(n=>n.classList.remove('mg-dragging','mg-drop'));
    }
    function reorder(from,to) {
      if (disabled || destroyed || from===to || from<0 || to<0 || from>=items.length || to>=items.length) return;
      const next = [...items];
      next.splice(to,0,...next.splice(from,1));
      items=next;
      render();
      status.textContent='已移动照片，点击原来的保存按钮提交修改。';
      options.onChange?.([...items]);
    }
    function remove(i) {
      if (disabled) return;
      items=items.filter((_,j)=>j!==i);
      render(); status.textContent='已移除照片，保存后生效。';
      options.onChange?.([...items]);
    }
    function targetIndex(e) {
      const row=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-mg-index]');
      return row && list.contains(row) ? Number(row.dataset.mgIndex) : null;
    }
    function render() {
      clearDrag();
      status.textContent = items.length ? '拖动 ≡ 或点击箭头调整顺序；第一张为封面。' : '还没有照片。';
      list.replaceChildren(...items.map((src,i) => {
        const row=el('div','mg-sort-row');row.dataset.mgIndex=String(i);
        const handle=button('mg-handle','≡','拖动照片 '+(i+1),()=>{});
        handle.disabled=disabled;
        handle.addEventListener('pointerdown',e=>{
          if(disabled || !e.isPrimary || e.button!==0) return;
          e.preventDefault(); handle.setPointerCapture(e.pointerId);
          drag={id:e.pointerId,from:i,handle};row.classList.add('mg-dragging');
        });
        handle.addEventListener('pointermove',e=>{
          if(!drag || drag.id!==e.pointerId) return;
          list.querySelectorAll('.mg-drop').forEach(n=>n.classList.remove('mg-drop'));
          const to=targetIndex(e);if(to!==null && to!==i) list.children[to]?.classList.add('mg-drop');
        });
        handle.addEventListener('pointerup',e=>{
          if(!drag || drag.id!==e.pointerId) return;
          const to=targetIndex(e);clearDrag();if(to!==null) reorder(i,to);
        });
        handle.addEventListener('pointercancel',clearDrag);
        handle.addEventListener('lostpointercapture',clearDrag);
        const preview=button('mg-sort-preview','','查看照片 '+(i+1),()=>open(items,i));
        const img=el('img');img.src=src;img.alt='照片 '+(i+1);preview.append(img);
        preview.disabled=disabled;
        const label=el('div','mg-sort-label','照片 '+(i+1));
        if(i===0) label.append(el('small','','封面'));
        else {
          const cover=button('mg-set-cover','设为封面','将照片 '+(i+1)+' 设为封面',()=>reorder(i,0));
          cover.disabled=disabled; label.append(cover);
        }
        const up=button('mg-sort-btn','↑','向前移动照片 '+(i+1),()=>reorder(i,i-1));
        const down=button('mg-sort-btn','↓','向后移动照片 '+(i+1),()=>reorder(i,i+1));
        up.disabled=disabled||i===0;down.disabled=disabled||i===items.length-1;
        row.append(handle,preview,label,up,down);
        if(options.allowRemove!==false){
          const del=button('mg-sort-btn mg-remove','×','移除照片 '+(i+1),()=>remove(i));
          del.disabled=disabled;row.append(del);
        }
        return row;
      }));
    }
    render();
    return {
      getPhotos:()=>[...items],
      setPhotos(photos){if(!destroyed){items=Array.isArray(photos)?photos.filter(valid):[];render();}},
      setDisabled(value){if(!destroyed){disabled=Boolean(value);render();}},
      destroy(){clearDrag();destroyed=true;root.remove();}
    };
  }

  window.MemoryGallery = Object.freeze({open,mountSorter});
})();
