// HTML templates. Used at build time (vite.config.js renders the whole page into static HTML)
// and in the browser (main.js re-renders the live parts with fresh data).
import { site, categories, projects, writing as writingConfig } from '../config/projects.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// "{n} 条" -> with values HTML-escaped; `strong` wraps each value in <strong>.
export function fmt(template, vars = {}, strong = false) {
  return esc(template).replace(/\{(\w+)\}/g, (_, k) => strong ? `<strong>${esc(vars[k])}</strong>` : esc(vars[k]));
}

// Date-only strings ("2026-10-12") are calendar dates; timestamps are shown in Beijing time,
// so the build-time HTML and the browser render agree.
export function formatDate(value, lang) {
  if (!value) return '';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const d = new Date(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'short', day: 'numeric', timeZone: dateOnly ? 'UTC' : 'Asia/Shanghai' }).format(d);
}

const num = (n, lang) => new Intl.NumberFormat(lang).format(n);

const icon = {
  github: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>',
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M7 17L17 7M8 7h9v9"/></svg>',
  code: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M16 18l6-6-6-6M8 6l-6 6 6 6"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></g></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></g></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="7 4 20 12 7 20 7 4"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M18 6L6 18M6 6l12 12"/></svg>',
  chevron: '<svg class="i-chevron" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6"/></svg>',
};

const projectUrl = (p, t) => (t.lang === 'en' && p.urlEn) || p.url;

// ---- live parts (also rendered in the browser) ----

export function liveFigures(kind, data, t) {
  const L = t.live;
  const d = kind === 'jobs' ? data.jobs : kind === 'econ' ? data.econ : null;
  if (!d) return `<li>${esc(L.unavailable)}</li>`;
  if (kind === 'jobs') return `<li>${fmt(L.jobsTotal, { n: num(d.total, t.lang) }, true)}</li>`;
  return `<li>${fmt(L.econQuarter, { q: d.latestQuarter }, true)}</li><li>${fmt(L.econCountries, { n: d.countries }, true)}</li>`;
}

export function liveStamp(kind, data, t) {
  const d = kind === 'jobs' ? data.jobs : data.econ;
  return d?.updatedAt ? fmt(t.live.updated, { date: formatDate(d.updatedAt, t.lang) }) : '';
}

export function postList(feed, t) {
  if (!feed?.posts?.length) return `<li class="empty">${esc(t.live.unavailable)}</li>`;
  return feed.posts.slice(0, writingConfig.posts).map(p => `<li><a href="${esc(p.url)}"><span class="post-title">${esc(p.title)}</span><time datetime="${esc(p.date)}">${esc(formatDate(p.date, t.lang))}</time></a></li>`).join('');
}

export function commitList(github, t) {
  if (!github?.commits?.length) return `<li class="empty">${esc(t.activity.empty)}</li>`;
  return github.commits.map(c => `<li><a class="repo" href="${esc(c.repoUrl)}">${esc(c.repo)}</a><a class="msg" href="${esc(c.url)}">${esc(c.message)}</a><time datetime="${esc(c.date)}">${esc(formatDate(c.date, t.lang))}</time></li>`).join('');
}

export const fetchedStamp = (d, t) => d?.fetchedAt ? fmt(t.live.fetched, { date: formatDate(d.fetchedAt, t.lang) }) : '';

// ---- plain typographic metadata (no decorative pills) ----

function metaBlock(p, text, t) {
  return `<div class="meta-block" aria-label="${esc(t.card.techLabel)}">
    <p class="tech-line">${p.tech.map(x => esc(x)).join(' · ')}</p>
    <ul class="hl-list">${text.highlights.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
  </div>`;
}

function cardToggle(id, moreLabel, lessLabel) {
  return `<button type="button" class="card-toggle" data-card-toggle aria-expanded="false" aria-controls="more-${esc(id)}" data-more="${esc(moreLabel)}" data-less="${esc(lessLabel)}"><span>${esc(moreLabel)}</span>${icon.chevron}</button>`;
}

// ---- cards ----

function websiteCard(p, t, data) {
  const text = t.projects[p.id];
  const url = projectUrl(p, t);
  const s = `/media/screens/${p.screenshot}`;
  const alt = device => fmt(t.card.screenshotAlt, { name: text.name, device });
  return `<article class="card card-website glass-surface reveal" id="work-${esc(p.id)}">
  <div class="media-inset">
    <a class="shots kinetic-media" href="${esc(url)}" tabindex="-1" aria-hidden="true">
      <img class="shot-desktop" src="${s}-desktop-800.webp" srcset="${s}-desktop-800.webp 800w, ${s}-desktop-1280.webp 1280w" sizes="(min-width: 960px) 540px, 100vw" width="1280" height="800" alt="${alt(t.card.desktop)}" loading="lazy" decoding="async">
      <img class="shot-mobile" src="${s}-mobile.webp" width="390" height="844" alt="${alt(t.card.mobile)}" loading="lazy" decoding="async">
    </a>
  </div>
  <div class="card-body">
    <div class="card-top">
      <h3>${esc(text.name)}</h3>
      <p class="desc">${esc(text.desc)}</p>
    </div>
    <div class="live">
      <ul class="figures" data-live="${esc(p.live)}">${liveFigures(p.live, data, t)}</ul>
      <p class="stamp" data-live-stamp="${esc(p.live)}">${liveStamp(p.live, data, t)}</p>
    </div>
    <div class="card-collapse" id="more-${esc(p.id)}">
      <div class="card-collapse-inner">
        ${metaBlock(p, text, t)}
      </div>
    </div>
    <div class="actions">
      <a class="btn btn-primary" href="${esc(url)}">${esc(t.card.visit)}${icon.arrow}</a>
      <a class="action-link mobile-hide-collapsed" href="${esc(p.source)}">${icon.code}<span>${esc(t.card.source)}</span></a>
      ${cardToggle(p.id, t.card.moreDetails, t.card.lessDetails)}
    </div>
  </div>
</article>`;
}

// Install command switcher with sliding thumb + copy button.
function installBlock(p, t, extra = '', note = '') {
  return `<div class="install" data-install>
      <div class="seg" role="group" aria-label="${esc(t.card.installFor)}">
        <span class="seg-thumb" aria-hidden="true"></span>
        ${p.install.map((x, i) => `<button type="button" data-command="${esc(x.command)}" aria-pressed="${i === 0}">${esc(x.label)}</button>`).join('')}
      </div>
      <pre><code>${esc(p.install[0].command)}</code></pre>
      ${note ? `<p class="install-note">${esc(note)}</p>` : ''}
      <div class="actions">
        <button type="button" class="btn btn-primary" data-copy data-label="${esc(t.card.copyInstall)}" data-done="${esc(t.card.copied)}" data-fail="${esc(t.card.copyFailed)}">${icon.copy}<span>${esc(t.card.copyInstall)}</span></button>
        <a class="action-link" href="${esc(p.source)}">${icon.code}<span>${esc(t.card.source)}</span></a>
        ${extra}
      </div>
      <p class="sr-only" role="status" aria-live="polite" data-copy-status></p>
    </div>`;
}

function skillVisual(p, text, t) {
  if (p.image) {
    const m = `/media/${p.image}`;
    const [w, h] = p.imageSize || [];
    const viewFull = text.viewFull || t.card.viewFull;
    return `<div class="media-inset">
      <a class="skill-stage kinetic-media" href="${m}-1080.webp" aria-label="${esc(viewFull)}">
        <img src="${m}-640.webp" srcset="${m}-640.webp 640w, ${m}-1080.webp 1080w" sizes="(min-width: 960px) 380px, 100vw" width="${w}" height="${h}" alt="${esc(text.imageAlt || t.card.posterAlt)}" loading="lazy" decoding="async">
        ${text.imageNote ? `<span class="stage-caption">${esc(text.imageNote)}</span>` : ''}
      </a>
    </div>`;
  }
  return `<div class="media-inset">
    <div class="skill-stage skill-specimen kinetic-media" aria-hidden="true">
      <div class="specimen-inner">
        <div class="specimen-head">
          <span class="specimen-num">84</span>
          <span class="specimen-swatches">
            <span style="--sw:#3B82F6"></span>
            <span style="--sw:#020308"></span>
            <span style="--sw:#93C5FD"></span>
            <span style="--sw:#FFFFFF"></span>
          </span>
        </div>
        <div class="specimen-meta">
          <strong>${esc(t.skills.specimenLabel)}</strong>
          <span>${esc(t.skills.specimenSub)}</span>
        </div>
      </div>
    </div>
  </div>`;
}

function skillCard(p, t) {
  const text = t.projects[p.id];
  const m = p.image ? `/media/${p.image}` : '';
  const viewFull = text.viewFull || t.card.viewFull;
  return `<article class="card card-skill glass-surface reveal" id="work-${esc(p.id)}">
  ${skillVisual(p, text, t)}
  <div class="card-body">
    <div class="card-top">
      <h3>${esc(text.name)}</h3>
      <p class="desc">${esc(text.desc)}</p>
    </div>
    <div class="card-collapse" id="more-${esc(p.id)}">
      <div class="card-collapse-inner">
        ${metaBlock(p, text, t)}
        ${installBlock(p, t, p.image ? `<a class="action-link" href="${m}-1080.webp"><span>${esc(viewFull)}</span>${icon.arrow}</a>` : '')}
      </div>
    </div>
    <div class="mobile-toggle-row">
      ${cardToggle(p.id, t.card.installDetails, t.card.lessDetails)}
    </div>
  </div>
</article>`;
}

function toolCard(p, t) {
  const text = t.projects[p.id];
  const catTitle = t.sections[p.category]?.title || '';
  return `<article class="card card-tool glass-surface reveal" id="work-${esc(p.id)}">
  <span class="anchor-offset" id="${esc(p.category)}"></span>
  <div class="card-body">
    <div class="card-top">
      <p class="cat-label">${esc(catTitle)}</p>
      <h3>${esc(text.name)}</h3>
      <p class="desc">${esc(text.desc)}</p>
    </div>
    <div class="card-collapse" id="more-${esc(p.id)}">
      <div class="card-collapse-inner">
        ${metaBlock(p, text, t)}
        <p class="requirements">${esc(text.requirements)}</p>
        <div class="actions">
          <a class="btn btn-primary" href="${esc(p.download)}">${esc(t.card.download)}${icon.arrow}</a>
          <a class="action-link" href="${esc(p.source)}">${icon.code}<span>${esc(t.card.source)}</span></a>
        </div>
      </div>
    </div>
    <div class="mobile-toggle-row">
      ${cardToggle(p.id, t.card.downloadDetails, t.card.lessDetails)}
    </div>
  </div>
</article>`;
}

function pluginCard(p, t) {
  const text = t.projects[p.id];
  const catTitle = t.sections[p.category]?.title || '';
  return `<article class="card card-plugin glass-surface reveal" id="work-${esc(p.id)}">
  <span class="anchor-offset" id="${esc(p.category)}"></span>
  <div class="card-body">
    <div class="plugin-info">
      <p class="cat-label">${esc(catTitle)}</p>
      <h3>${esc(text.name)}</h3>
      <p class="desc">${esc(text.desc)}</p>
      <div class="card-collapse" id="more-${esc(p.id)}">
        <div class="card-collapse-inner">
          ${metaBlock(p, text, t)}
        </div>
      </div>
    </div>
    <div class="card-collapse" data-card-extra>
      <div class="card-collapse-inner">
        ${installBlock(p, t, p.package ? `<a class="action-link" href="${esc(p.package)}"><span>${esc(t.card.package)}</span>${icon.arrow}</a>` : '', text.installNote)}
      </div>
    </div>
    <div class="mobile-toggle-row">
      ${cardToggle(p.id, t.card.installDetails, t.card.lessDetails)}
    </div>
  </div>
</article>`;
}

function demoPreviewAttrs(p, text, t) {
  const url = projectUrl(p, t);
  const promptAttr = p.prompt ? ` data-demo-prompt="${esc(JSON.stringify(p.prompt))}"` : '';
  return `href="${esc(url)}" data-demo-preview data-demo-title="${esc(text.name)}" data-demo-model="${esc(p.model || '')}"${promptAttr}`;
}

function demoCard(p, t, featured = false) {
  const text = t.projects[p.id];
  const d = t.demo;
  const previewAttrs = demoPreviewAttrs(p, text, t);
  const promptBtnAttrs = p.prompt
    ? `data-copy-prompt="${esc(JSON.stringify(p.prompt))}"`
    : `disabled title="${esc(d.promptPending)}"`;
  const cls = featured ? 'card card-demo card-demo-featured glass-surface reveal' : 'card card-demo glass-surface reveal';
  return `<article class="${cls}" id="work-${esc(p.id)}">
  <div class="media-inset">
    <a class="demo-media kinetic-media" ${previewAttrs} aria-label="${esc(d.preview)} · ${esc(text.name)}">
      <img class="demo-shot" src="${esc(p.image)}" width="1280" height="800" alt="${esc(text.imageAlt)}" loading="${featured ? 'eager' : 'lazy'}" decoding="async">
      <span class="demo-play" aria-hidden="true">${icon.play}</span>
    </a>
  </div>
  <div class="card-body">
    <div class="demo-head">
      ${p.model ? `<p class="demo-meta">${esc(p.model)}</p>` : ''}
      <h3>${esc(text.name)}</h3>
      <p class="desc">${esc(text.desc)}</p>
    </div>
    <div class="card-collapse" id="more-${esc(p.id)}">
      <div class="card-collapse-inner">
        <div class="demo-details">
          <h4>${esc(d.details)}</h4>
          <ul>${text.highlights.map(detail => `<li>${esc(detail)}</li>`).join('')}</ul>
        </div>
        <p class="stamp">${esc(text.requirements)}</p>
      </div>
    </div>
    <div class="actions">
      <a class="btn btn-primary" ${previewAttrs} aria-label="${esc(d.preview)} · ${esc(text.name)}">${icon.play}<span>${esc(d.preview)}</span></a>
      <button type="button" class="action-link mobile-hide-collapsed" ${promptBtnAttrs} data-label="${esc(d.copyPrompt)}" data-done="${esc(t.card.copied)}" data-fail="${esc(d.copyFailed)}">${icon.copy}<span>${esc(d.copyPrompt)}</span></button>
      ${cardToggle(p.id, t.card.moreDetails, t.card.lessDetails)}
    </div>
    <p class="sr-only" role="status" data-copy-status></p>
  </div>
</article>`;
}

function renderVibeCodingSection(c, t) {
  const items = projects.filter(p => p.category === c.id);
  const s = t.sections[c.id];
  const featured = items.find(p => p.featured) || items[0];
  const gallery = items.filter(p => p !== featured);
  return `<section class="section" id="${esc(c.id)}" aria-labelledby="h-${esc(c.id)}">
  <div class="section-head reveal">
    <h2 id="h-${esc(c.id)}">${esc(s.title)}</h2>
    ${s.desc ? `<p>${esc(s.desc)}</p>` : ''}
  </div>
  ${featured ? demoCard(featured, t, true) : ''}
  ${gallery.length ? `<div class="cards cards-demo-grid">${gallery.map(p => demoCard(p, t, false)).join('\n')}</div>` : ''}
</section>`;
}

function renderEngineeringSection(t) {
  const toolItems = projects.filter(p => p.category === 'desktopTools' || p.category === 'rootModules');
  const pluginItems = projects.filter(p => p.category === 'harnessPlugins');
  const s = t.sections.engineering;
  return `<section class="section" id="engineering" aria-labelledby="h-engineering">
  <div class="section-head reveal">
    <h2 id="h-engineering">${esc(s.title)}</h2>
    <p>${esc(s.desc)}</p>
  </div>
  <div class="engineering-grid">
    ${toolItems.map(p => toolCard(p, t)).join('\n')}
    ${pluginItems.map(p => pluginCard(p, t)).join('\n')}
  </div>
</section>`;
}

const layouts = { website: websiteCard, skill: skillCard };

// ---- page ----

export function renderPage(t, data, other) {
  const blog = t.lang === 'en' ? data.blogEn : data.blogZh;
  const blogHome = t.lang === 'en' ? `${site.blog}en/` : site.blog;

  const standardCategories = categories.filter(c => c.id === 'websites' || c.id === 'skills');
  const vibeCat = categories.find(c => c.id === 'vibeCoding');

  const standardSections = standardCategories.map(c => {
    const items = projects.filter(p => p.category === c.id);
    const s = t.sections[c.id];
    const gridClass = c.id === 'skills' ? 'cards cards-skill-grid' : 'cards cards-website';
    return `<section class="section" id="${esc(c.id)}" aria-labelledby="h-${esc(c.id)}">
  <div class="section-head reveal">
    <h2 id="h-${esc(c.id)}">${esc(s.title)}</h2>
    ${s.desc ? `<p>${esc(s.desc)}</p>` : ''}
  </div>
  <div class="${gridClass}">${items.map(p => layouts[c.layout](p, t, data)).join('\n')}</div>
</section>`;
  }).join('\n');

  return `<svg id="optical-defs" class="optical-defs" aria-hidden="true">
  <defs>
    <filter id="liquid-motion-blur" x="-4%" y="-12%" width="108%" height="124%" color-interpolation-filters="sRGB">
      <feGaussianBlur id="mb-gauss" in="SourceGraphic" stdDeviation="0 0" edgeMode="duplicate" result="blur"/>
      <feTurbulence id="mb-turb" type="fractalNoise" baseFrequency="0.014 0.055" numOctaves="1" seed="5" result="noise"/>
      <feDisplacementMap id="mb-disp" in="blur" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
</svg>
<div class="glass-backdrop" aria-hidden="true">
  <canvas id="astra-canvas" class="astra-canvas"></canvas>
</div>
<a class="skip" href="#main">${esc(t.nav.skip)}</a>
<header class="topbar">
  <div class="wrap">
    <div class="topbar-capsule glass-surface">
      <a class="brand" href="${esc(t.path)}">Aden Xie</a>
      <nav class="site-nav" aria-label="${esc(t.nav.menuLabel)}">
        <span class="nav-droplet" aria-hidden="true"></span>
        <a href="#writing">${esc(t.nav.writing)}</a>
        <a href="#vibeCoding">${esc(t.nav.vibeCoding)}</a>
        <a href="#websites">${esc(t.nav.websites)}</a>
        <a href="#skills">${esc(t.nav.skills)}</a>
        <a href="#engineering">${esc(t.nav.engineering)}</a>
      </nav>
      <div class="tools">
        <a class="pill" href="${esc(other.path)}" hreflang="${esc(other.lang)}" lang="${esc(other.lang)}" aria-label="${esc(t.nav.otherLangLabel)}" data-lang-link>${esc(t.nav.otherLang)}</a>
      </div>
    </div>
  </div>
</header>
<div class="hero-wrap">
  <div class="wrap">
    <section class="hero" aria-labelledby="h-name">
      <div class="hero-identity">
        <div class="avatar-ring">
          <img class="avatar" src="/media/avatar-192.webp" width="96" height="96" alt="${esc(t.hero.avatarAlt)}" fetchpriority="high">
        </div>
        <div class="hero-heading">
          <h1 id="h-name">${esc(t.hero.name)}</h1>
          <p class="intro">${esc(t.hero.intro)}</p>
        </div>
      </div>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#vibeCoding">${esc(t.hero.explore)}${icon.arrow}</a>
        <ul class="hero-inline-links">
          <li><a class="action-link" href="${esc(site.github)}">${icon.github}<span>${esc(t.hero.github)}</span></a></li>
          <li><a class="action-link" href="${esc(blogHome)}">${icon.pen}<span>${esc(t.hero.blog)}</span></a></li>
          <li><a class="action-link" href="mailto:${esc(site.email)}" aria-label="${esc(t.hero.email)}: ${esc(site.email)}">${icon.mail}<span>${esc(site.email)}</span></a></li>
        </ul>
      </div>
    </section>
  </div>
</div>
<main id="main" class="wrap">
  <section class="section section-writing" id="writing" aria-labelledby="h-writing">
    <div class="writing-grid glass-surface reveal">
      <div class="writing-aside">
        <h2 id="h-writing">${esc(t.sections.writing.title)}</h2>
        <p class="writing-sub">${esc(t.sections.writing.desc)}</p>
        <div class="writing-identity">
          <h3><a href="${esc(blogHome)}">${esc(t.writing.blogName)}</a></h3>
          <p class="desc">${esc(t.writing.blogDesc)}</p>
        </div>
        <div class="writing-meta">
          <p class="stamp" data-posts-stamp>${fetchedStamp(blog, t)}</p>
          <a class="action-link" href="${esc(blogHome)}"><span>${esc(t.sections.writing.more)}</span>${icon.arrow}</a>
        </div>
      </div>
      <div class="writing-main">
        <ol class="posts" data-posts>${postList(blog, t)}</ol>
      </div>
    </div>
  </section>
  ${vibeCat ? renderVibeCodingSection(vibeCat, t) : ''}
  ${standardSections}
  ${renderEngineeringSection(t)}
</main>
<footer class="footer">
  <div class="wrap">
    <section class="activity glass-surface reveal" aria-labelledby="h-activity">
      <div class="section-head">
        <h2 id="h-activity">${esc(t.sections.activity.title)}</h2>
        <p>${esc(t.sections.activity.desc)}</p>
      </div>
      <ol class="commits" data-commits>${commitList(data.github, t)}</ol>
      <p class="stamp activity-foot"><span data-commits-stamp>${fetchedStamp(data.github, t)}</span> · <a class="action-link" href="${esc(site.github)}"><span>${esc(t.activity.viewAll)}</span>${icon.arrow}</a></p>
    </section>
    <div class="colophon">
      <p>${esc(t.footer.dataNote)}</p>
      <p>${esc(t.footer.license)} <a class="action-link" href="${esc(site.github)}/portfolio"><span>${esc(t.footer.sourceCode)}</span></a></p>
      <p>© ${new Date().getFullYear()} Aden Xie</p>
    </div>
  </div>
</footer>
<div class="theater" id="demo-theater" hidden aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="theater-title">
  <div class="theater-backdrop" data-theater-close></div>
  <div class="theater-panel">
    <header class="theater-bar">
      <div class="theater-titles">
        <h2 id="theater-title">${esc(t.demo.modalTitle)}</h2>
        <p class="theater-model" data-theater-model></p>
      </div>
      <div class="theater-controls">
        <button type="button" class="action-link" data-theater-copy data-label="${esc(t.demo.copyPrompt)}" data-done="${esc(t.card.copied)}" data-fail="${esc(t.demo.copyFailed)}">${icon.copy}<span>${esc(t.demo.copyPrompt)}</span></button>
        <a class="action-link" href="#" target="_blank" rel="noopener" data-theater-full><span>${esc(t.demo.openFull)}</span>${icon.arrow}</a>
        <button type="button" class="pill icon-btn" data-theater-close aria-label="${esc(t.demo.close)}">${icon.close}</button>
      </div>
    </header>
    <div class="theater-stage" data-theater-stage>
      <div class="theater-loading" data-theater-loading>${esc(t.demo.loading)}</div>
    </div>
    <p class="sr-only" role="status" aria-live="polite" data-theater-status></p>
  </div>
</div>`;
}

export function renderHead(t, other) {
  const url = site.url + t.path;
  const og = `${site.url}/og.png`;
  return `<title>${esc(t.meta.title)}</title>
<meta name="description" content="${esc(t.meta.description)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap">
<link rel="canonical" href="${esc(url)}">
<link rel="alternate" hreflang="zh-CN" href="${site.url}/">
<link rel="alternate" hreflang="en" href="${site.url}/en/">
<link rel="alternate" hreflang="x-default" href="${site.url}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Aden Xie">
<meta property="og:title" content="${esc(t.meta.title)}">
<meta property="og:description" content="${esc(t.meta.description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:locale" content="${esc(t.meta.ogLocale)}">
<meta property="og:locale:alternate" content="${esc(other.meta.ogLocale)}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(t.meta.title)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#000000">`;
}
