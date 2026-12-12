/* Watch a clip here or use the direct channel link if the embed is unavailable. */
(() => {
  'use strict';
  const $ = id => document.getElementById('screen-' + id);
  const feed = window.JIAN_YT || {};
  const clips = ['videos', 'shorts'].flatMap(format =>
    (feed[format] || []).filter(v => v && /^[a-zA-Z0-9_-]{11}$/.test(v.id) && v.title)
      .map(v => ({ ...v, format, label: v.title.split('|')[0].trim() }))
  ).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!clips.length) {
    $('count').textContent = 'The latest clips are on YouTube.';
    return;
  }

  const dialog = $('player');
  let format = 'all', visible = [], current = 0;
  const youtube = v => 'https://www.youtube.com/watch?v=' + v.id;
  const buttons = Array.from($('tools').querySelectorAll('[data-format]'));

  function play(index) {
    const clip = visible[index];
    current = index;
    $('title').textContent = clip.label;
    $('out').href = youtube(clip);
    $('next').hidden = visible.length < 2;
    dialog.classList.toggle('jx-vertical', clip.format === 'shorts');
    const frame = document.createElement('iframe');
    frame.title = clip.label;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allowFullscreen = true;
    frame.src = 'https://www.youtube-nocookie.com/embed/' + clip.id + '?autoplay=1&playsinline=1';
    $('frame').replaceChildren(frame);
    if (!dialog.open) dialog.showModal();
  }
  $('close').addEventListener('click', () => dialog.close());
  $('next').addEventListener('click', () => play((current + 1) % visible.length));
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => $('frame').replaceChildren());

  function card(v, index) {
    const link = document.createElement('a');
    link.className = 'vtile';
    link.href = youtube(v);
    link.innerHTML = '<span class="vtile__media"><img alt="" loading="lazy" width="480" height="360"></span>' +
      '<span class="vtile__body"><span class="vtile__kick"></span><b class="vtile__title"></b></span>';
    const poster = link.querySelector('img');
    poster.onerror = () => { poster.hidden = true; };
    poster.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
    const date = new Date(v.date + 'T00:00:00Z');
    const stamp = isNaN(date) ? '' : ' · ' + date.toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
    });
    link.querySelector('.vtile__kick').textContent = (v.format === 'shorts' ? 'Short' : 'Video') + stamp;
    link.querySelector('.vtile__title').textContent = v.label;
    if (typeof dialog.showModal === 'function') {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.button) return;
        event.preventDefault();
        play(index);
      });
    }
    return link;
  }
  // A YouTube upload and its matching Short get one card in All, with the
  // regular video preferred. Both remain available in their format filters.
  function render() {
    const terms = $('search').value.trim().toLowerCase().split(/\s+/);
    const unique = new Map();
    clips.forEach(v => {
      if (format !== 'all' && v.format !== format) return;
      const title = v.title.toLowerCase();
      if (!terms.every(word => title.includes(word))) return;
      const key = format === 'all' ? title : v.id;
      if (!unique.has(key) || (unique.get(key).format === 'shorts' && v.format === 'videos')) unique.set(key, v);
    });
    visible = Array.from(unique.values());
    $('list').replaceChildren(...visible.map(card));
    $('count').textContent = visible.length
      ? visible.length + (visible.length === 1 ? ' clip' : ' clips') + ' · Newest first'
      : 'No matches. Try a different character or clear the search.';
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.format === format)));
  }
  buttons.forEach(b => b.addEventListener('click', () => { format = b.dataset.format; render(); }));
  $('search').addEventListener('input', render);
  $('tools').hidden = false;
  render();
})();
