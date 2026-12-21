/* DORAINE theme script */
(() => {
  const D = window.DORAINE || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  /* money */
  function formatMoney(cents, format = D.moneyFormat || '{{amount}}') {
    const n = (Number(cents) || 0) / 100;
    const fmt = (dec, th, ds) => { const [a, b] = n.toFixed(dec).split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, th) + (dec ? ds + b : ''); };
    return format.replace(/\{\{\s*(\w+)\s*\}\}/, (_, k) => ({
      amount: fmt(2, ',', '.'), amount_no_decimals: fmt(0, ',', '.'),
      amount_with_comma_separator: fmt(2, '.', ','), amount_no_decimals_with_comma_separator: fmt(0, '.', ','),
      amount_with_apostrophe_separator: fmt(2, "'", '.'), amount_with_period_and_space_separator: fmt(2, ' ', '.')
    }[k] ?? fmt(2, ',', '.')));
  }

  /* toast */
  let tt;
  function toast(text, href, label) {
    const t = $('#toast'); if (!t) return;
    t.textContent = ''; const s = document.createElement('span'); s.textContent = text; t.append(s);
    if (href) { const a = document.createElement('a'); a.href = href; a.textContent = label; t.append(a); }
    t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200);
  }
  function bump(el) { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  /* cart */
  function setCartCount(n) {
    const bag = $('#bag'); if (!bag) return; const b = bag.querySelector('b');
    b.textContent = n; b.classList.toggle('on', n > 0); bag.setAttribute('aria-label', `Sepet, ${n} ürün`); bump(b);
  }
  async function refreshCount() { try { const r = await fetch(D.routes.cart + '.js'); const c = await r.json(); setCartCount(c.item_count); } catch (e) {} }
  async function addToCart(body) {
    const r = await fetch(D.routes.cart_add + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.description || j.message || 'Ürün sepete eklenemedi.');
    await refreshCount();
    return j;
  }

  /* favourites, kept in this browser */
  const FK = 'doraine-favs';
  const readFavs = () => { try { return JSON.parse(localStorage.getItem(FK)) || []; } catch (e) { return []; } };
  const writeFavs = f => { try { localStorage.setItem(FK, JSON.stringify(f)); } catch (e) {} };
  function syncHearts() {
    const f = readFavs();
    $$('[data-handle].heart, .heart-big[data-handle]').forEach(h => {
      const on = f.includes(h.dataset.handle); h.setAttribute('aria-pressed', on);
      if (h.classList.contains('heart-big')) { h.dataset.label = on ? 'Favorilerde' : 'Favorilere ekle'; h.setAttribute('aria-label', on ? 'Favorilerden çıkar' : 'Favorilere ekle'); }
    });
    const fb = $('#favs b'); if (fb) { fb.textContent = f.length; fb.classList.toggle('on', f.length > 0); $('#favs').setAttribute('aria-label', `Favoriler, ${f.length} ürün`); }
  }
  function toggleFav(handle) {
    let f = readFavs(); const on = !f.includes(handle);
    f = on ? [...f, handle] : f.filter(x => x !== handle); writeFavs(f); syncHearts();
    if (on) bump($('#favs b'));
    toast(on ? D.strings.favAdded : D.strings.favRemoved, on ? D.favsUrl : '', D.strings.goFavs);
    if ($('[data-favorites]')) renderFavs();
  }
  async function renderFavs() {
    const grid = $('#fav-grid'), empty = $('#fav-empty'); if (!grid) return;
    const f = readFavs();
    empty.hidden = f.length > 0;
    const html = await Promise.all(f.map(h => fetch(`/products/${encodeURIComponent(h)}?view=card`).then(r => r.ok ? r.text() : '').catch(() => '')));
    grid.innerHTML = html.join('');
    if (!grid.children.length) empty.hidden = false;
    syncHearts();
  }

  /* shared clicks */
  document.addEventListener('click', async e => {
    const add = e.target.closest('.add[data-variant]'), heart = e.target.closest('.heart[data-handle], .heart-big[data-handle]');
    if (add) {
      e.preventDefault(); const t = add.querySelector('.t');
      try {
        await addToCart({ items: [{ id: Number(add.dataset.variant), quantity: 1 }] });
        if (t) t.textContent = 'Sepete eklendi'; add.classList.add('done');
        if (add.closest('#cdrawer') && D.reloadCart) { await D.reloadCart(); toast(`${add.dataset.title} ${D.strings.added}`); return; }
        if (location.pathname === D.routes.cart && add.closest('.up1, .upsell')) { location.reload(); return; }
        toast(`${add.dataset.title} ${D.strings.added}`, D.routes.cart, D.strings.goCart);
      } catch (err) { toast(err.message); }
      setTimeout(() => { if (t) t.textContent = 'Sepete ekle'; add.classList.remove('done'); }, 1600);
    }
    if (heart) { e.preventDefault(); toggleFav(heart.dataset.handle); }
  });

  /* rails */
  function rails(root = document) {
    $$('[data-rail]', root).forEach(r => {
      if (r.dataset.ready) return; r.dataset.ready = 1;
      const sec = r.closest('section'), bar = sec && sec.querySelector('.track i');
      const upd = () => { if (!bar) return; const max = r.scrollWidth - r.clientWidth, w = Math.max(.15, Math.min(1, r.clientWidth / Math.max(1, r.scrollWidth))); bar.style.width = w * 100 + '%'; bar.style.left = (max > 0 ? r.scrollLeft / max * (1 - w) : 0) * 100 + '%'; };
      r.addEventListener('scroll', upd, { passive: true }); new ResizeObserver(upd).observe(r);
      r.tabIndex = 0; r.setAttribute('aria-label', 'Ürünler, yana kaydırın');
      r.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); r.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * r.clientWidth * .8, behavior: 'smooth' }); } });
      sec && sec.querySelectorAll('.arrows button').forEach(b => b.addEventListener('click', () => r.scrollBy({ left: b.dataset.dir * r.clientWidth * .8, behavior: 'smooth' })));
    });
  }

  /* header */
  function header() {
    const ann = $$('.announce li:not(.sep)'); let ai = 0; if (ann[0]) ann[0].classList.add('on');
    const A = $('.announce'), mqA = matchMedia('(max-width:1023px)'); let paused = false;
    if (A && ann.length > 1) {
      A.addEventListener('mouseenter', () => paused = true); A.addEventListener('mouseleave', () => paused = false);
      setInterval(() => { if (!mqA.matches || rm() || paused) return; ann[ai].classList.remove('on'); ai = (ai + 1) % ann.length; ann[ai].classList.add('on'); }, 3500);
    }
    const mb = $('.menu-btn'), nav = $('#nav');
    if (mb && nav) {
      const placeNav = () => { const h = $('.section-header') || mb.closest('header'); if (h) nav.style.setProperty('--nav-top', Math.max(0, Math.round(h.getBoundingClientRect().bottom)) + 'px'); };
      addEventListener('resize', () => { if (nav.classList.contains('open')) placeNav(); });
      mb.addEventListener('click', () => { const o = !nav.classList.contains('open'); if (o) placeNav(); nav.classList.toggle('open', o); mb.setAttribute('aria-expanded', o); mb.setAttribute('aria-label', o ? 'Menüyü kapat' : 'Menüyü aç'); });
      nav.addEventListener('click', e => { if (e.target.closest('a') && nav.classList.contains('open')) mb.click(); });
    }
    $$('.has-sub').forEach(hs => {
      const nb = hs.querySelector('.nav-btn');
      const set = o => { hs.classList.toggle('open', o); nb.setAttribute('aria-expanded', o); };
      nb.addEventListener('click', () => set(!hs.classList.contains('open')));
      hs.addEventListener('mouseenter', () => nb.setAttribute('aria-expanded', true));
      hs.addEventListener('mouseleave', () => { if (!hs.classList.contains('open')) nb.setAttribute('aria-expanded', false); });
      document.addEventListener('click', e => { if (!hs.contains(e.target)) set(false); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && hs.classList.contains('open')) { set(false); nb.focus(); } });
    });
    const sb = $('#srch-btn'), sf = $('#srch'), q = $('#q');
    if (sb && sf) {
      const setS = o => { sf.hidden = !o; sb.setAttribute('aria-expanded', o); if (o) q.focus(); else sb.focus(); };
      sb.addEventListener('click', () => setS(sf.hidden));
      sf.querySelector('.srch-x').addEventListener('click', () => setS(false));
      document.addEventListener('click', e => { if (!sf.hidden && !sf.contains(e.target) && !sb.contains(e.target)) { sf.hidden = true; sb.setAttribute('aria-expanded', false); } });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sf.hidden) setS(false); });
      liveSearch(sf, q);
    }
  }

  /* live product suggestions under the search box, from the first letter typed.
     The catalogue is small, so its product list is fetched once (products.json) and matched here,
     Turkish letters included (ş = s, ı = i …). Shopify's suggest endpoint is the fallback. */
  function liveSearch(sf, q) {
    const box = $('#srch-res', sf); if (!box) return;
    const list = $('ul', box), st = $('.srch-st', box), all = $('.srch-all', box);
    let timer, cur = -1, index = null, loading = null;
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const norm = s => String(s || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, c => ({ 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' }[c])).replace(/i̇/g, 'i');
    const show = on => { box.hidden = !on; q.setAttribute('aria-expanded', on); if (!on) { cur = -1; q.removeAttribute('aria-activedescendant'); } };
    const thumb = u => u ? u + (u.includes('?') ? '&' : '?') + 'width=120' : '';
    const KEY = 'doraine-pindex';
    const load = () => loading || (loading = (async () => {
      try { const c = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < 30 * 60e3) return (index = c.p); } catch (e) {}
      const out = [];
      for (let page = 1; page <= 8; page++) {
        const r = await fetch(`${D.routes.root.replace(/\/$/, '')}/products.json?limit=250&page=${page}`, { headers: { Accept: 'application/json' } });
        if (!r.ok) throw 0;
        const ps = (await r.json()).products || [];
        ps.forEach(p => {
          const vs = p.variants || [], av = vs.some(v => v.available);
          const price = Math.min(...vs.map(v => Math.round(parseFloat(v.price) * 100)).filter(n => !isNaN(n)));
          out.push({ t: p.title, u: `${D.routes.root.replace(/\/$/, '')}/products/${p.handle}`, p: isFinite(price) ? price : null, i: p.images?.[0]?.src || '', a: av,
            k: norm([p.title, p.product_type, (p.tags || []).join(' '), vs.map(v => v.title).filter(t => t && t !== 'Default Title').join(' ')].join(' ')), n: norm(p.title) });
        });
        if (ps.length < 250) break;
      }
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), p: out })); } catch (e) {}
      return (index = out);
    })().catch(() => (index = null)));
    const match = v => {
      const n = norm(v).trim(), words = n.split(/\s+/);
      return index.map(p => {
        if (!words.every(w => p.k.includes(w))) return null;
        let s = 1;
        if (p.n.startsWith(n)) s = 4; else if (p.n.split(/\s+/).some(w => w.startsWith(words[0]))) s = 3; else if (p.n.includes(words[0])) s = 2;
        if (n.length === 1 && s < 3 && !p.k.split(/\s+/).some(w => w.startsWith(n))) return null;
        return { p, s: s + (p.a ? 0.5 : 0) };
      }).filter(Boolean).sort((a, b) => b.s - a.s || a.p.t.localeCompare(b.p.t, 'tr')).slice(0, 6).map(x => x.p);
    };
    const viaSuggest = async v => {
      if (!D.routes.predict) return [];
      const r = await fetch(`${D.routes.predict}.json?q=${encodeURIComponent(v)}&resources[type]=product&resources[limit]=6&resources[options][unavailable_products]=last`, { headers: { Accept: 'application/json' } });
      const ps = r.ok ? ((await r.json())?.resources?.results?.products || []) : [];
      return ps.map(p => ({ t: p.title, u: p.url, p: p.price != null ? Math.round(parseFloat(String(p.price)) * 100) : null, i: p.image || p.featured_image?.url || '' }));
    };
    const render = (v, ps) => {
      cur = -1;
      list.innerHTML = ps.map((p, i) => `<li role="option" id="sr-${i}" aria-selected="false"><a href="${esc(p.u)}" tabindex="-1"><span class="sr-im">${p.i ? `<img src="${esc(thumb(p.i))}" alt="" width="56" height="56" loading="lazy">` : ''}</span><span class="sr-tx"><span class="sr-n">${esc(p.t)}</span><span class="sr-p">${p.p != null ? formatMoney(p.p) : ''}</span></span></a></li>`).join('');
      st.textContent = ps.length ? `${ps.length} ürün bulundu` : 'Bu aramayla eşleşen ürün bulunamadı.';
      st.classList.toggle('vh', ps.length > 0);
      all.textContent = `Tüm sonuçları gör: “${v}”`;
      show(true);
    };
    const run = async v => {
      await load();
      if (q.value.trim() !== v) return;
      let ps = index ? match(v) : [];
      if (!index) { try { ps = await viaSuggest(v); } catch (e) { ps = []; } }
      if (q.value.trim() === v) render(v, ps);
    };
    q.addEventListener('focus', () => { load(); if (q.value.trim() && list.children.length) show(true); });
    q.addEventListener('input', () => {
      const v = q.value.trim(); clearTimeout(timer);
      if (!v) { show(false); return; }
      timer = setTimeout(() => run(v), index ? 0 : 120);
    });
    q.addEventListener('keydown', e => {
      const items = $$('li', list); if (box.hidden || !items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((li, i) => li.setAttribute('aria-selected', i === cur));
        q.setAttribute('aria-activedescendant', items[cur].id); items[cur].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && cur > -1) { e.preventDefault(); location.href = $('a', items[cur]).href; }
    });
  }

  /* page transition */
  function transition() {
    const pt = $('#pt'); if (!pt) return;
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download') || rm()) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.protocol.indexOf('http') !== 0) return;
      if (u.pathname === location.pathname && u.search === location.search) return;
      if (/^\/(checkout|account|cart\/)/.test(u.pathname)) return;
      e.preventDefault(); pt.classList.add('leave'); setTimeout(() => { location.href = u.href; }, 210);
    });
    window.addEventListener('pageshow', e => { if (e.persisted) pt.classList.remove('leave'); });
  }

  /* product page */
  function product() {
    const root = $('[data-product]'); if (!root) return;
    const stage = $('#stage'), thumbs = $$('.thumbs-v button', root), dots = $$('.dots i', root);
    const figs = stage ? $$('figure', stage) : [];
    const go = i => stage.scrollTo({ left: i * stage.clientWidth, behavior: rm() ? 'auto' : 'smooth' });
    thumbs.forEach(b => b.addEventListener('click', () => go(+b.dataset.i)));
    if (stage) {
      stage.addEventListener('scroll', () => { const i = Math.round(stage.scrollLeft / stage.clientWidth); thumbs.forEach((b, k) => b.setAttribute('aria-current', k === i)); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
      stage.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const i = Math.round(stage.scrollLeft / stage.clientWidth) + (e.key === 'ArrowRight' ? 1 : -1); go(Math.max(0, Math.min(figs.length - 1, i))); } });
      if (matchMedia('(hover:hover) and (pointer:fine)').matches) figs.forEach(f => {
        const img = f.querySelector('img'); if (!img) return;
        f.addEventListener('click', () => f.classList.toggle('zoom'));
        f.addEventListener('mousemove', e => { if (!f.classList.contains('zoom')) return; const r = f.getBoundingClientRect(); img.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; });
        f.addEventListener('mouseleave', () => f.classList.remove('zoom'));
      });
    }
    const form = $('#pform'), vid = $('#vid'), btn = $('#addbtn'), err = $('#perr'), qty = $('#qty');
    let variants = []; try { variants = JSON.parse($('#pdata').textContent); } catch (e) {}
    const pick = () => {
      const opts = $$('input[data-opt]:checked', form).sort((a, b) => a.dataset.opt - b.dataset.opt).map(i => i.value);
      const v = variants.find(x => opts.every((o, k) => x.options[k] === o));
      $$('input[data-opt]:checked', form).forEach(i => { const l = $(`[data-opt-label="${i.dataset.opt}"]`, form); if (l) l.textContent = i.value; });
      if (!v) { btn.disabled = true; btn.querySelector('span').textContent = 'Bu seçenek yok'; return; }
      vid.value = v.id;
      $('#pprice').textContent = formatMoney(v.price);
      const cmp = $('#pcompare'); const c = D.compareMode === 'fixed' ? v.price + Math.round((D.compareAmount || 0) * 100) : D.compareMode === 'percent' ? Math.ceil((v.price * 100 / (100 - D.comparePercent) - 90) / 100) * 100 + 90 : D.compareMode === 'compare' ? (v.compare_at_price || 0) : 0;
      cmp.innerHTML = c > v.price ? `<s>${formatMoney(c)}</s>` : '';
      btn.disabled = !v.available; btn.querySelector('span').textContent = v.available ? 'Sepete ekle' : 'Tükendi';
      const u = new URL(location.href); u.searchParams.set('variant', v.id); history.replaceState(null, '', u);
      if (v.featured_media) { const i = figs.findIndex(f => f.dataset.media == v.featured_media.id); if (i >= 0) go(i); }
    };
    $$('input[data-opt]', form).forEach(i => i.addEventListener('change', pick));
    $$('.qty [data-q]', form).forEach(b => b.addEventListener('click', () => { qty.value = Math.max(1, Math.min(10, (+qty.value || 1) + +b.dataset.q)); }));
    form.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try {
        await addToCart({ items: [{ id: Number(vid.value), quantity: Math.max(1, +qty.value || 1) }] });
        toast(`${$('h1', root).textContent} ${D.strings.added}`, D.routes.cart, D.strings.goCart);
      } catch (x) { err.textContent = x.message; }
      btn.disabled = false;
    });
  }

  /* related products */
  async function related() {
    const s = $('[data-reco]'); if (!s || s.querySelector('[data-rail]')) return;
    try {
      const html = await (await fetch(s.dataset.url)).text();
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      const inner = tmp.querySelector('[data-reco]'); if (inner && inner.innerHTML.trim()) { s.innerHTML = inner.innerHTML; rails(s); syncHearts(); }
    } catch (e) {}
  }

  /* collection page */
  function collection() {
    const fb = $('#fbtn'), panel = $('#fpanel');
    if (fb && panel) fb.addEventListener('click', () => { const o = panel.hidden; panel.hidden = !o; fb.setAttribute('aria-expanded', o); });
    const grid = $('#grid'), dens = $('.dens'); if (!grid || !dens) return;
    const apply = (c, desk) => { $$(desk ? '.dens .d-d' : '.dens .d-m').forEach(x => { x.setAttribute('aria-pressed', x.dataset.c === c); grid.classList.remove(x.dataset.c); }); grid.classList.add(c); };
    try { const s = JSON.parse(localStorage.getItem('doraine-dens')) || {}; if (s.d) apply(s.d, true); if (s.m) apply(s.m, false); } catch (e) {}
    dens.addEventListener('click', e => {
      const b = e.target.closest('[data-c]'); if (!b) return; const desk = b.classList.contains('d-d'); apply(b.dataset.c, desk);
      try { const s = JSON.parse(localStorage.getItem('doraine-dens')) || {}; s[desk ? 'd' : 'm'] = b.dataset.c; localStorage.setItem('doraine-dens', JSON.stringify(s)); } catch (x) {}
    });
  }

  /* cart page */
  function cart() {
    const root = $('#cart-root'); if (!root) return;
    root.addEventListener('click', async e => {
      const b = e.target.closest('[data-line]'); if (!b) return;
      const form = $('#cartform'); if (form) form.classList.add('busy');
      try {
        const id = root.dataset.section;
        const r = await fetch(D.routes.cart_change + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ line: +b.dataset.line, quantity: +b.dataset.qty, sections: [id], sections_url: location.pathname }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.description || 'Sepet güncellenemedi.');
        const tmp = document.createElement('div'); tmp.innerHTML = j.sections[id];
        const fresh = tmp.querySelector('#cart-root'); if (fresh) { root.innerHTML = fresh.innerHTML; pickUp1(root); }
        setCartCount(j.item_count);
        if (+b.dataset.qty === 0) toast('Ürün sepetten kaldırıldı');
      } catch (x) { toast(x.message); if (form) form.classList.remove('busy'); }
    });
  }

  /* cart suggestion: show one random product from the rendered candidates */
  function pickUp1(root = document) {
    $$('[data-up1]', root).forEach(box => {
      const rows = $$('.up1-row', box); if (rows.length < 2) return;
      const k = Math.floor(Math.random() * rows.length);
      rows.forEach((r, i) => { r.hidden = i !== k; });
    });
  }

  /* side cart on desktop */
  function drawer() {
    const box = $('#cdrawer'); if (!box || !D.cartDrawer) return;
    const desk = matchMedia('(min-width:861px)');
    let last = null;
    const load = async (html) => {
      if (!html) { const r = await fetch(`${D.routes.root}?sections=cart-drawer`); const j = await r.json(); html = j['cart-drawer']; }
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      const inner = tmp.querySelector('.cd-in'); box.innerHTML = ''; if (inner) { box.append(inner); pickUp1(box); }
    };
    const open = async () => {
      last = document.activeElement; document.documentElement.classList.add('cd-open'); document.body.style.overflow = 'hidden';
      try { await load(); } catch (e) { location.href = D.routes.cart; return; }
      const x = box.querySelector('.cd-x'); if (x) x.focus(); else box.focus();
    };
    const close = () => { document.documentElement.classList.remove('cd-open'); document.body.style.overflow = ''; if (last) last.focus(); };
    D.openCart = open;
    D.reloadCart = async () => { try { await load(); } catch (e) {} };
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href]');
      if (a && desk.matches && !e.metaKey && !e.ctrlKey) {
        const u = new URL(a.href, location.href);
        if (u.origin === location.origin && u.pathname === D.routes.cart && location.pathname !== D.routes.cart && !a.closest('.cdrawer')) { e.preventDefault(); e.stopPropagation(); open(); return; }
      }
      if (e.target.closest('[data-cd-close]')) close();
    }, true);
    document.addEventListener('keydown', e => {
      if (!document.documentElement.classList.contains('cd-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { const f = $$('a[href],button:not([disabled])', box); if (!f.length) return; const first = f[0], lastEl = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); } else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); } }
    });
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-cd-line]'); if (!b) return;
      const inn = box.querySelector('.cd-in'); if (inn) inn.classList.add('cd-busy');
      try {
        const r = await fetch(D.routes.cart_change + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ line: +b.dataset.cdLine, quantity: +b.dataset.cdQty, sections: ['cart-drawer'] }) });
        const j = await r.json(); if (!r.ok) throw new Error(j.description || 'Sepet güncellenemedi.');
        await load(j.sections['cart-drawer']); setCartCount(j.item_count);
        const x = box.querySelector('.cd-x'); if (x) x.focus();
      } catch (x) { toast(x.message); if (inn) inn.classList.remove('cd-busy'); }
    });
  }

  /* header hides while scrolling down, comes back as soon as the page scrolls up */
  function smartHeader() {
    const wrap = $('.section-header'); if (!wrap) return;
    let lastY = scrollY, ticking = false;
    const busy = () => !$('#srch')?.hidden || $('#nav')?.classList.contains('open') || $('.has-sub.open') || document.documentElement.classList.contains('cd-open');
    addEventListener('scroll', () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const y = scrollY, d = y - lastY;
        if (y < 120 || d < -4 || busy()) wrap.classList.remove('hide');
        else if (d > 6) wrap.classList.add('hide');
        lastY = y; ticking = false;
      });
    }, { passive: true });
    wrap.addEventListener('focusin', () => wrap.classList.remove('hide'));
  }

  /* hero slider: swipe/scroll-snap, dots, autoplay that pauses on hover, focus and touch */
  function slider() {
    $$('[data-slider]').forEach(root => {
      const track = $('[data-track]', root), slides = [...track.children], dots = $$('[data-dots] button', root), dotsBox = $('[data-dots]', root);
      if (slides.length < 2) return;
      let i = 0, timer = null, paused = false;
      const sec = +root.dataset.autoplay || 0;
      const go = (n, smooth = true) => { i = (n + slides.length) % slides.length; track.scrollTo({ left: i * track.clientWidth, behavior: smooth && !rm() ? 'smooth' : 'auto' }); };
      const mark = () => {
        i = Math.round(track.scrollLeft / track.clientWidth);
        dots.forEach((d, k) => d.setAttribute('aria-current', k === i));
        if (dotsBox) dotsBox.classList.toggle('on-light', slides[i] && slides[i].dataset.light === 'true');
        slides.forEach((s, k) => s.toggleAttribute('inert', k !== i));
      };
      track.addEventListener('scroll', () => { clearTimeout(track._t); track._t = setTimeout(mark, 60); }, { passive: true });
      dots.forEach((d, k) => d.addEventListener('click', () => { go(k); restart(); }));
      root.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { go(i + 1); restart(); } if (e.key === 'ArrowLeft') { go(i - 1); restart(); } });
      const tick = () => { if (!paused && !document.hidden) go(i + 1); };
      const restart = () => { clearInterval(timer); if (sec > 0 && !rm()) timer = setInterval(tick, sec * 1000); };
      root.addEventListener('mouseenter', () => paused = true); root.addEventListener('mouseleave', () => paused = false);
      root.addEventListener('focusin', () => paused = true); root.addEventListener('focusout', () => paused = false);
      track.addEventListener('touchstart', () => { paused = true; }, { passive: true }); track.addEventListener('touchend', () => { setTimeout(() => paused = false, 4000); }, { passive: true });
      addEventListener('resize', () => go(i, false));
      mark(); restart();
    });
  }

  /* New Year pop-up: opens after a delay or at a scroll depth, then rests for 7 days */
  function xmasPop() {
    const root = $('#xpop'); if (!root) return;
    const KEY = 'doraine-xpop', WEEK = 7 * 864e5;
    const end = Date.parse(root.dataset.end); if (!isNaN(end) && Date.now() >= end) return;
    try { const t = +localStorage.getItem(KEY); if (t && Date.now() - t < WEEK) return; } catch (e) {}
    const box = $('.xpop-box', root), img = $('.xpop-im img', root), mobile = matchMedia('(max-width:760px)');
    let shown = false, last = null, timer = null;
    const rest = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} };
    const onScroll = () => { const max = document.documentElement.scrollHeight - innerHeight; if (max > 0 && scrollY / max * 100 >= +root.dataset.scroll) open(); };
    const close = () => {
      if (!shown) return; rest(); root.classList.remove('on');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => { root.hidden = true; }, rm() ? 0 : 300);
      if (last && document.contains(last)) last.focus();
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab' && !mobile.matches) {
        const f = $$('a[href],button', box), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === a || document.activeElement === box)) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    function open() {
      if (shown) return;
      const sf = $('#srch'), nv = $('#nav');
      if (document.documentElement.classList.contains('cd-open') || (sf && !sf.hidden) || (nv && nv.classList.contains('open'))) { clearTimeout(timer); timer = setTimeout(open, 4000); return; }
      shown = true; clearTimeout(timer); removeEventListener('scroll', onScroll);
      if (img && img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
      box.setAttribute('aria-modal', mobile.matches ? 'false' : 'true');
      last = document.activeElement; root.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('on')));
      box.focus({ preventScroll: true });
      document.addEventListener('keydown', onKey);
    }
    root.addEventListener('click', e => { if (e.target.closest('[data-xpop-close]')) close(); if (e.target.closest('[data-xpop-go]')) rest(); });
    timer = setTimeout(open, (+root.dataset.delay || 7) * 1000);
    addEventListener('scroll', onScroll, { passive: true });
  }

  header(); smartHeader(); drawer(); transition(); slider(); xmasPop(); pickUp1(); rails(); syncHearts(); product(); related(); collection(); cart();
  if ($('[data-favorites]')) renderFavs();
  window.addEventListener('storage', e => { if (e.key === FK) syncHearts(); });
})();
