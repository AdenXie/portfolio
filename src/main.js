import './style.css';
import zh from './i18n/zh.json';
import en from './i18n/en.json';
import { liveSources, site, writing } from './config/projects.js';
import { parseJobs, parseEcon, parseBlogFeed, pickRepos, pickCommits, mergeCommits, githubApi } from './lib/live.js';
import { liveFigures, liveStamp, postList, commitList, fetchedStamp } from './lib/render.js';

const t = document.documentElement.lang === 'en' ? en : zh;
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const store = {
  get(storage, k) { try { return JSON.parse(window[storage].getItem(k)); } catch { return null; } },
  set(storage, k, v) { try { window[storage].setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

// ---- scrolled topbar state ----
const syncScrolled = () => root.classList.toggle('scrolled', window.scrollY > 16);
window.addEventListener('scroll', syncScrolled, { passive: true });
syncScrolled();

// ---- lazy-loaded Three.js Astra Astrolabe background (non-blocking) ----
const getAstraScroll = () => {
  const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  const fold = Math.min(1, Math.max(0, window.scrollY / Math.max(window.innerHeight * 0.85, 360)));
  return [progress, fold];
};

let astra = null;
const loadAstra = () => import('./lib/astra-bg.js').then(({ initAstraBackground }) => {
  astra = initAstraBackground($('#astra-canvas'));
  if (astra) astra.setScroll(...getAstraScroll());
}).catch(e => console.info('[astra] fallback:', e.message));

if ('requestIdleCallback' in window) requestIdleCallback(loadAstra, { timeout: 600 });
else requestAnimationFrame(loadAstra);

// ---- staggered blur-to-sharp entrance ----
const reveals = $$('.reveal');
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  for (const group of $$('.cards, .engineering-grid')) {
    $$('.reveal', group).forEach((el, idx) => el.style.setProperty('--stagger', String(idx % 6)));
  }
  root.classList.add('anim');
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.02 });

  const revealPassed = () => {
    const vh = window.innerHeight;
    for (const el of reveals) {
      if (el.classList.contains('in')) continue;
      if (el.getBoundingClientRect().top < vh * 0.96) {
        el.classList.add('in');
        io.unobserve(el);
      }
    }
  };

  reveals.forEach(el => io.observe(el));
  window.addEventListener('scroll', revealPassed, { passive: true });
  requestAnimationFrame(revealPassed);
}

// ---- luminous sliding nav capsule (layoutId-style) + 250ms English text scramble ----
const siteNav = $('.site-nav');
if (siteNav) {
  const navLinks = $$('a[href^="#"]', siteNav);
  const targets = navLinks.map(a => ({ link: a, el: $(a.getAttribute('href')) })).filter(x => x.el);
  let activeLink = null;
  let hoveredLink = null;

  function placeDroplet(link) {
    if (!link) {
      siteNav.classList.remove('has-active');
      return;
    }
    siteNav.classList.add('has-active');
    siteNav.style.setProperty('--nav-x', `${link.offsetLeft}px`);
    siteNav.style.setProperty('--nav-w', `${link.offsetWidth}px`);
  }

  function updateActiveNav() {
    const marker = window.scrollY + 150;
    let current = targets[0]?.link || null;
    for (const item of targets) {
      const top = item.el.getBoundingClientRect().top + window.scrollY;
      if (top <= marker) current = item.link;
    }
    if (current !== activeLink) {
      if (activeLink) activeLink.classList.remove('is-active');
      activeLink = current;
      if (activeLink) activeLink.classList.add('is-active');
      if (!hoveredLink) placeDroplet(activeLink);
    }
  }

  navLinks.forEach(a => {
    a.addEventListener('pointerenter', () => {
      hoveredLink = a;
      placeDroplet(a);
    });
    a.addEventListener('click', () => {
      if (activeLink) activeLink.classList.remove('is-active');
      activeLink = a;
      activeLink.classList.add('is-active');
      placeDroplet(a);
    });
  });
  siteNav.addEventListener('pointerleave', () => {
    hoveredLink = null;
    placeDroplet(activeLink);
  });
  window.addEventListener('scroll', updateActiveNav, { passive: true });
  window.addEventListener('resize', () => placeDroplet(hoveredLink || activeLink), { passive: true });
  updateActiveNav();
  requestAnimationFrame(() => siteNav.classList.add('is-ready'));
  if (document.fonts?.ready) document.fonts.ready.then(() => placeDroplet(hoveredLink || activeLink));
}

if (!reducedMotion.matches) {
  const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const LOWER = 'abcdefghijklmnopqrstuvwxyz0123456789/_-.';

  function bindTextScramble(el) {
    const original = el.textContent.trim();
    if (!original || !/^[A-Za-z0-9\s.&/-]+$/.test(original) || !/[A-Za-z]/.test(original)) return;

    let rafId = 0;
    el.addEventListener('pointerenter', e => {
      if (e.pointerType === 'touch') return;
      if (rafId) cancelAnimationFrame(rafId);

      const width = Math.ceil(el.getBoundingClientRect().width);
      el.style.minWidth = `${width}px`;

      const duration = 250;
      const start = performance.now();
      let lastTick = 0;

      const tick = now => {
        const progress = Math.min(1, (now - start) / duration);
        if (progress >= 1) {
          el.textContent = original;
          el.style.minWidth = '';
          rafId = 0;
          return;
        }
        if (now - lastTick >= 30) {
          lastTick = now;
          const resolved = Math.floor(progress * original.length);
          let out = '';
          for (let i = 0; i < original.length; i++) {
            const ch = original[i];
            if (i < resolved || ch === ' ') {
              out += ch;
            } else {
              const pool = ch >= 'A' && ch <= 'Z' ? UPPER : LOWER;
              out += pool[Math.floor(Math.random() * pool.length)];
            }
          }
          el.textContent = out;
        }
        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    });
  }

  $$('.topbar-capsule .site-nav a, .topbar-capsule .tools .pill').forEach(bindTextScramble);
}

// ---- lightweight passive scroll sync for Astra 3D ring (zero scroll blur) ----
window.addEventListener('scroll', () => {
  if (astra) astra.setScroll(...getAstraScroll());
}, { passive: true });

// ---- unified Bento glass card cool-silver spotlight & magnetic buttons ----
if (finePointer.matches && !reducedMotion.matches) {
  for (const surface of $$('.glass-surface:not(.topbar-capsule)')) {
    let surfaceFrame = 0;
    let cx = 0;
    let cy = 0;
    surface.addEventListener('pointermove', e => {
      const r = surface.getBoundingClientRect();
      cx = e.clientX - r.left;
      cy = e.clientY - r.top;
      if (!surfaceFrame) {
        surfaceFrame = requestAnimationFrame(() => {
          surface.style.setProperty('--mx', `${cx.toFixed(0)}px`);
          surface.style.setProperty('--my', `${cy.toFixed(0)}px`);
          surfaceFrame = 0;
        });
      }
    }, { passive: true });
  }

  for (const btn of $$('.btn-primary')) {
    btn.addEventListener('pointermove', e => {
      const r = btn.getBoundingClientRect();
      const dx = ((e.clientX - r.left) / r.width - 0.5) * 8;
      const dy = ((e.clientY - r.top) / r.height - 0.5) * 6;
      btn.style.setProperty('--btn-x', `${dx.toFixed(1)}px`);
      btn.style.setProperty('--btn-y', `${dy.toFixed(1)}px`);
    }, { passive: true });
    btn.addEventListener('pointerleave', () => {
      btn.style.setProperty('--btn-x', '0px');
      btn.style.setProperty('--btn-y', '0px');
    });
  }
}

// ---- copy buttons ----
function bindCopy(copy, status, readText, fallbackTarget) {
  copy.addEventListener('click', async () => {
    const label = $('span', copy);
    let ok = false;
    try { await navigator.clipboard.writeText(readText()); ok = true; }
    catch {
      if (fallbackTarget) {
        const range = document.createRange(); range.selectNodeContents(fallbackTarget);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
        try { ok = document.execCommand('copy'); } catch { ok = false; }
      }
    }
    const msg = ok ? copy.dataset.done : copy.dataset.fail;
    label.textContent = msg;
    if (status) status.textContent = msg;
    copy.classList.toggle('done', ok);
    clearTimeout(copy.timer);
    copy.timer = setTimeout(() => { label.textContent = copy.dataset.label; copy.classList.remove('done'); }, 2000);
  });
}

// ---- install command & liquid droplet segmented thumb ----
const syncThumb = (seg, stretch = false) => {
  const active = $('button[aria-pressed="true"]', seg);
  const thumb = $('.seg-thumb', seg);
  if (!active) return;
  seg.style.setProperty('--thumb-x', `${active.offsetLeft}px`);
  seg.style.setProperty('--thumb-w', `${active.offsetWidth}px`);
  if (thumb && stretch && !reducedMotion.matches) {
    thumb.classList.add('stretching');
    clearTimeout(thumb.stretchTimer);
    thumb.stretchTimer = setTimeout(() => thumb.classList.remove('stretching'), 170);
  }
};

for (const box of $$('[data-install]')) {
  const seg = $('.seg', box);
  const code = $('code', box);
  const status = $('[data-copy-status]', box);
  for (const b of $$('[data-command]', box)) {
    b.addEventListener('click', () => {
      $$('[data-command]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      code.textContent = b.dataset.command;
      if (seg) syncThumb(seg, true);
    });
  }
  if (seg) syncThumb(seg, false);
  bindCopy($('[data-copy]', box), status, () => code.textContent, code);
}
window.addEventListener('resize', () => $$('.seg').forEach(s => syncThumb(s, false)), { passive: true });
if (document.fonts?.ready) document.fonts.ready.then(() => $$('.seg').forEach(s => syncThumb(s, false)));

for (const copy of $$('[data-copy-prompt]')) {
  const prompt = JSON.parse(copy.dataset.copyPrompt);
  bindCopy(copy, $('[data-copy-status]', copy.closest('article')), () => prompt);
}

// ---- mobile collapsible cards ----
for (const btn of $$('[data-card-toggle]')) {
  btn.addEventListener('click', () => {
    const card = btn.closest('.card');
    if (!card) return;
    const expanded = card.classList.toggle('is-expanded');
    btn.setAttribute('aria-expanded', String(expanded));
    const label = $('span', btn);
    if (label) label.textContent = expanded ? btn.dataset.less : btn.dataset.more;
    if (expanded) {
      requestAnimationFrame(() => $$('.seg', card).forEach(s => syncThumb(s, false)));
    }
  });
}

// ---- in-page Vibe Coding theater modal (yields 100% GPU from Astra to demo) ----
const theater = $('#demo-theater');
if (theater) {
  const titleEl = $('#theater-title', theater);
  const modelEl = $('[data-theater-model]', theater);
  const fullLink = $('[data-theater-full]', theater);
  const copyBtn = $('[data-theater-copy]', theater);
  const statusEl = $('[data-theater-status]', theater);
  const stageEl = $('[data-theater-stage]', theater);
  const closeTriggers = $$('[data-theater-close]', theater);
  const closeBtn = $('button[data-theater-close]', theater);

  let currentPrompt = '';
  let lastTrigger = null;
  let closeTimer = 0;

  bindCopy(copyBtn, statusEl, () => currentPrompt);

  function openTheater(trigger) {
    clearTimeout(closeTimer);
    if (astra) astra.pause();
    lastTrigger = trigger;
    const url = trigger.getAttribute('href');
    const title = trigger.dataset.demoTitle || '';
    const model = trigger.dataset.demoModel || '';
    const rawPrompt = trigger.dataset.demoPrompt;

    titleEl.textContent = title;
    modelEl.textContent = model;
    modelEl.hidden = !model;
    fullLink.setAttribute('href', url);

    if (rawPrompt) {
      currentPrompt = JSON.parse(rawPrompt);
      copyBtn.disabled = false;
      copyBtn.title = '';
    } else {
      currentPrompt = '';
      copyBtn.disabled = true;
      copyBtn.title = t.demo.promptPending;
    }

    const prevIframe = $('iframe', stageEl);
    if (prevIframe) prevIframe.remove();
    stageEl.classList.remove('loaded');

    const iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.title = title;
    iframe.allow = 'accelerometer; fullscreen';
    iframe.addEventListener('load', () => stageEl.classList.add('loaded'), { once: true });
    stageEl.appendChild(iframe);

    theater.hidden = false;
    theater.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    requestAnimationFrame(() => theater.classList.add('is-open'));
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeTheater() {
    if (theater.hidden) return;
    theater.classList.remove('is-open');
    theater.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');

    const cleanup = () => {
      theater.hidden = true;
      const iframe = $('iframe', stageEl);
      if (iframe) iframe.remove();
      stageEl.classList.remove('loaded');
      if (astra) astra.resume();
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus({ preventScroll: true });
    };

    if (reducedMotion.matches) {
      cleanup();
    } else {
      closeTimer = setTimeout(cleanup, 260);
    }
  }

  for (const trigger of $$('[data-demo-preview]')) {
    trigger.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openTheater(trigger);
    });
  }
  closeTriggers.forEach(el => el.addEventListener('click', closeTheater));
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !theater.hidden) closeTheater();
  });
}

// ---- live data (same-origin, see vercel.json) ----
const getJson = async url => {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};
const now = () => new Date().toISOString();
const data = {};
const set = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };

async function refreshWorks() {
  const [jobs, econ] = await Promise.allSettled([
    getJson(liveSources.jobs.path).then(parseJobs),
    Promise.all([getJson(liveSources.econQuarterly.path), getJson(liveSources.econWorldBank.path)]).then(([q, w]) => parseEcon(q, w)),
  ]);
  for (const [kind, r] of [['jobs', jobs], ['econ', econ]]) {
    if (r.status !== 'fulfilled') continue;
    data[kind] = r.value;
    set(`[data-live="${kind}"]`, liveFigures(kind, data, t));
    set(`[data-live-stamp="${kind}"]`, liveStamp(kind, data, t));
  }
}

async function refreshPosts() {
  const feed = parseBlogFeed(await getJson(t.lang === 'en' ? liveSources.blogEn.path : liveSources.blogZh.path), writing.posts);
  feed.fetchedAt = now();
  set('[data-posts]', postList(feed, t));
  set('[data-posts-stamp]', fetchedStamp(feed, t));
}

// GitHub has CORS and a per-visitor limit of 60 requests an hour; one visit uses about five,
// and the result is kept for the browser session.
async function refreshCommits() {
  const key = 'portfolio:commits:v1';
  let github = store.get('sessionStorage', key);
  if (!github || Date.now() - Date.parse(github.fetchedAt) > 15 * 60 * 1000) {
    const repos = pickRepos(await getJson(githubApi.repos(site.githubUser)));
    const lists = await Promise.all(repos.map(async r => pickCommits(r, await getJson(githubApi.commits(r)))));
    github = { commits: mergeCommits(lists), fetchedAt: now() };
    store.set('sessionStorage', key, github);
  }
  set('[data-commits]', commitList(github, t));
  set('[data-commits-stamp]', fetchedStamp(github, t));
}

// Failures keep the build-time snapshot that is already in the HTML.
const quiet = p => p.catch(e => console.info('[live] kept snapshot:', e.message));
const start = () => { quiet(refreshWorks()); quiet(refreshPosts()); quiet(refreshCommits()); };
if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2000 }); else setTimeout(start, 300);
