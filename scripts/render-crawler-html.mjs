/**
 * Writes LinkedIn posts and the 190-article archive into the HTML,
 * then builds zh/index.html. Re-run from the repo root:
 *   node scripts/render-crawler-html.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Single source of truth for freshness dates (JSON-LD dateModified, llms*.txt). Keep sitemap.xml <lastmod> in sync.
const SITE_UPDATED_ISO = '2026-12-17';
const SITE_UPDATED_LONG = '17 December 2026';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const posts = JSON.parse(readFileSync(join(root, 'linkedin-posts.json'), 'utf8'));
const notes = JSON.parse(readFileSync(join(root, 'lifo-notes.json'), 'utf8'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function seriesById(id) {
  return notes.series.find((s) => s.id === id) || null;
}

function seriesName(id, lang, full) {
  const s = seriesById(id);
  if (!s) return '';
  if (lang === 'zh') return full ? s.zh : s.shortZh;
  return full ? s.en : s.shortEn;
}

function formatDate(iso, lang) {
  if (!iso) return '';
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  if (lang === 'zh') return `${p[0]}年${Number(p[1])}月${Number(p[2])}日`;
  return `${Number(p[2])} ${MONTHS[Number(p[1]) - 1]} ${p[0]}`;
}

function linkAttrs(url) {
  return `href="${esc(url)}" target="_blank" rel="noopener"`;
}

const COPY = {
  en: { lead: 'Lead essay', featured: 'Featured', pending: 'Link to come', all: 'All', count: (n) => `${n} article${n === 1 ? '' : 's'}` },
  zh: { lead: '主文', featured: '精选', pending: '链接待补', all: '全部', count: (n) => `${n} 篇` },
};

function renderPosts() {
  const sorted = posts.slice().sort((a, b) => new Date(b.date) - new Date(a.date));
  return sorted.map((p) => {
    const cls = 'post-card reveal-item' + (p.feature ? ' feature' : '');
    let inner = '';
    if (p.cover) {
      inner += `<span class="card-cover" style="background-image:url('${esc(p.cover)}')" aria-hidden="true"></span><span class="card-cover-veil" aria-hidden="true"></span>`;
    }
    inner += `<span class="post-tag">${esc(p.tag)}</span>`
      + `<p class="post-text">${esc(p.text)}</p>`
      + `<span class="post-meta"><span class="post-date">${esc(p.date)}</span></span>`;
    return `<a class="${cls}" href="${esc(p.url)}" target="_blank" rel="noopener">${inner}</a>`;
  }).join('\n');
}

function renderFunds(lang) {
  const t = COPY[lang];
  return notes.highlights.funds.map((fund) => {
    let lead = null;
    const rest = [];
    fund.pieces.forEach((p) => {
      if (p.lead && !lead) lead = p;
      else rest.push(p);
    });
    let html = `<article class="fund-card" data-fund="${esc(fund.id)}">`;
    html += '<header class="fund-head">';
    html += `<p class="fund-code">${esc(fund.code)}</p>`;
    html += `<p class="fund-name" translate="no">${esc(fund.nameZh)}</p>`;
    html += `<p class="fund-name-en">${esc(fund.nameEn)}</p>`;
    html += '</header><div class="fund-body">';
    if (lead) {
      html += `<a class="fund-lead" ${linkAttrs(lead.url)}>`;
      html += `<span class="fund-kicker">${esc(t.lead)}</span>`;
      html += `<span class="fund-lead-title" translate="no">${esc(lead.title)}</span>`;
      html += `<time datetime="${esc(lead.date)}">${esc(formatDate(lead.date, lang))}</time>`;
      html += '</a>';
    }
    html += '<ul class="fund-related">';
    rest.forEach((p) => {
      const source = p.external ? (lang === 'zh' ? p.sourceZh : p.sourceEn) : '';
      html += `<li><a ${linkAttrs(p.url)}><span class="fund-rel-meta">`;
      if (p.date) html += `<time datetime="${esc(p.date)}">${esc(p.date)}</time>`;
      else if (source) html += `<span class="fund-source">${esc(source)}</span>`;
      html += `</span><span class="fund-rel-title" translate="no">${esc(p.title)}`;
      if (p.date && source) html += ` <span class="fund-source">${esc(source)}</span>`;
      html += '</span></a></li>';
    });
    html += '</ul></div></article>';
    return html;
  }).join('\n');
}

function renderSigs(lang) {
  return notes.highlights.signature.map((p) => {
    const label = lang === 'zh' ? p.labelZh : p.labelEn;
    return `<a class="sig-card" ${linkAttrs(p.url)}>`
      + `<span class="sig-label">${esc(label)}</span>`
      + `<span class="sig-title" translate="no">${esc(p.title)}</span>`
      + `<span class="sig-meta"><time datetime="${esc(p.date)}">${esc(formatDate(p.date, lang))}</time>`
      + `<span class="sig-series">${esc(seriesName(p.series, lang, true))}</span></span>`
      + '</a>';
  }).join('\n');
}

function sortedArticles() {
  return notes.articles.slice().sort((a, b) => {
    if (a.date === b.date) return a.title < b.title ? 1 : -1;
    return a.date < b.date ? 1 : -1;
  });
}

function rowHtml(a, lang, showSeries) {
  const t = COPY[lang];
  const flag = a.featured ? `<span class="archive-flag">${esc(t.featured)}</span>` : '';
  let end = '';
  if (!a.url) end += `<span class="archive-pending">${esc(t.pending)}</span>`;
  if (showSeries) end += `<span class="archive-series">${esc(seriesName(a.series, lang, false))}</span>`;
  const inner = `<time datetime="${esc(a.date)}">${esc(a.date)}</time>`
    + `<span class="archive-title" translate="no">${esc(a.title)}${flag}</span>`
    + (end ? `<span class="archive-end">${end}</span>` : '');
  const cls = 'archive-row' + (a.featured ? ' is-featured' : '') + (!a.url ? ' is-pending' : '');
  if (!a.url) return `<div class="${cls}">${inner}</div>`;
  return `<a class="${cls}" ${linkAttrs(a.url)}>${inner}</a>`;
}

function renderArchive(lang) {
  const rows = sortedArticles();
  let html = '';
  notes.series.forEach((s) => {
    const items = rows.filter((a) => a.series === s.id);
    if (!items.length) return;
    const blurb = lang === 'zh' ? s.blurbZh : s.blurbEn;
    const name = lang === 'zh' ? s.zh : s.en;
    html += '<section class="series-group">';
    html += `<h4 class="series-group-title"><span>${esc(name)}</span><span class="series-count">${items.length}</span></h4>`;
    html += `<p class="series-blurb">${esc(blurb)}</p>`;
    html += `<div class="archive-rows">${items.map((a) => rowHtml(a, lang, false)).join('')}</div>`;
    html += '</section>';
  });
  return html;
}

function renderFilters(lang) {
  const t = COPY[lang];
  const counts = { '': notes.articles.length };
  notes.series.forEach((s) => { counts[s.id] = 0; });
  notes.articles.forEach((a) => { counts[a.series] = (counts[a.series] || 0) + 1; });
  let html = `<button type="button" class="series-chip is-active" data-series="" aria-pressed="true">${esc(t.all)}<span class="chip-n">${counts['']}</span></button>`;
  notes.series.forEach((s) => {
    const name = lang === 'zh' ? s.shortZh : s.shortEn;
    html += `<button type="button" class="series-chip" data-series="${esc(s.id)}" aria-pressed="false">${esc(name)}<span class="chip-n">${counts[s.id]}</span></button>`;
  });
  return html;
}

function fill(html, name, content) {
  const re = new RegExp(`<!-- ${name} -->[\\s\\S]*?<!-- /${name} -->`);
  if (!re.test(html)) throw new Error('missing marker ' + name);
  return html.replace(re, `<!-- ${name} -->\n${content}\n<!-- /${name} -->`);
}

function inject(html, lang) {
  let out = html;
  out = fill(out, 'LINKEDIN_POSTS', renderPosts());
  out = fill(out, 'FUND_GRID', renderFunds(lang));
  out = fill(out, 'SIG_GRID', renderSigs(lang));
  out = fill(out, 'SERIES_FILTERS', renderFilters(lang));
  out = fill(out, 'NOTES_COUNT', COPY[lang].count(notes.articles.length));
  out = fill(out, 'ARCHIVE_LIST', renderArchive(lang));
  return out;
}

function mustReplace(html, from, to, label) {
  if (!html.includes(from)) throw new Error('Chinese replacement missed: ' + label);
  return html.replace(from, to);
}

function prefixAssets(html) {
  html = html.replace(/(src|href)="(?!https?:|\/\/|#|mailto:|zh\/|\.\.\/)([^"]+)"/g, '$1="../$2"');
  html = html.replace(/poster="(?!https?:|\.\.\/)([^"]+)"/g, 'poster="../$1"');
  html = html.replace(/srcset="([^"]+)"/g, (_, value) => {
    const next = value.replace(/(^|,\s*)(?!https?:|\.\.\/)(\S+)/g, (m, sep, url) => sep + '../' + url);
    return `srcset="${next}"`;
  });
  html = html.replace(/url\('(?!https?:|\.\.\/)([^']+)'\)/g, "url('../$1')");
  return html;
}

const ZH_ABOUT = `
        <p>
          李佛（Fred Li，本名李冠乐）是<strong><a href="https://www.gobi.vc" target="_blank" rel="noopener" class="body-link">戈壁创投（Gobi Partners）</a></strong>董事总经理及大学创科总经理，在大湾区工作。他推动高校科研成果转化为可商业化的公司。
        </p>
        <p>
          李佛拥有逾15年私募市场交易、管理营运和企业重整的经验，既做过交易，也曾任企业总经理，是《李佛创投笔记》公众号作者。他毕业于香港大学，持有工商管理学士学位（主修会计及财务），并于香港科技大学取得生物科技理学硕士学位。他是香港会计师公会（HKICPA）的注册会计师（CPA）及认证环境、社会和管治分析师（CESGA）。
        </p>
        <p>
          事业始于德勤财务顾问服务部，担任重组专员。此后在多家创投和私募股权基金任职，积累全周期交易经验并担任投资组合公司董事，包括灏信资本（MFO）资深投资经理、中信里昂资本（CLSA Capital Partners）副总裁以及海银国际（Hywin International）执行董事。作为先前投资组合公司 Gaia Group（一家拥有1,000名员工的企业）的集团总经理，他完成了企业转型与数字化变革。
        </p>
        <p>
          他的经验集中在高校技术转化、医疗和生物科技、绿色科技与企业解决方案。他长期担任香港各大学、香港生物科技学会（BIOHK）、香港科技园（HKSTP）、数码港、新加坡国立大学（NUS）及中国生物制药协会（BIOCHINA）等生态伙伴的讲师、咨询委员会成员、评审委员、培训师及导师。
        </p>
        <p>
          他是香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授。大学创投相关基金包括与香港大学合作的 <a class="body-link" href="https://hku.hk/press/c_news_detail_29006.html" target="_blank" rel="noopener">Gobi–HKU Fund I</a>（戈壁–港大基金 I）、与香港科技大学合作的 Gobi-Redbird Innovation Fund，以及香港浸会大学与戈壁创投合作设立、由香港投资管理有限公司支持的 <a class="body-link" href="https://www.hkbu.edu.hk/en/whats-new/press-release/2026/1124-hkbu-launches-two-flagship-entrepreneurship-funds-to-propel-startup-growth-and-accelerate-the-translation-of-cutting-edge-research.html" target="_blank" rel="noopener">Gobi–HKBU Venture Fund</a>。
        </p>`;

const ZH_APPOINTMENTS = `
        <li class="reveal-item">香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授</li>
        <li class="reveal-item">香港浸会大学硕士课程（影响力投资）讲师、客座副教授</li>
        <li class="reveal-item">深圳创投协会、投资分析师VCA实战培训导师</li>
        <li class="reveal-item">香港科技园加速器计划及ELITE计划评审委员</li>
        <li class="reveal-item">香港大学及香港理工大学客座培训导师</li>
        <li class="reveal-item">香港大学医学院技术转移中心专家小组成员及导师</li>
        <li class="reveal-item">香港工业总会医疗工程及创新委员会执行委员会委员</li>
        <li class="reveal-item">京津冀国家技术创新中心 颠覆性技术项目论证评审专家</li>
        <li class="reveal-item">RAISe+计划（香港大学、香港科技大学等）评审委员</li>
        <li class="reveal-item">香港大学天使投资网络创始委员会成员</li>
        <li class="reveal-item">TSSSU+计划（香港大学、香港科技大学、香港中文大学、香港理工大学、香港浸会大学、香港城市大学）评审委员</li>
        <li class="reveal-item">香港理工大学PolyVentures投资委员会顾问及评审委员</li>
        <li class="reveal-item">新加坡国立大学BLOCK71常驻创业导师及独立顾问</li>
        <li class="reveal-item">香港科技大学及香港中文大学（深圳研究院）常驻创业导师</li>`;

const ZH_FAQ = `
      <details class="faq-item reveal-item">
        <summary>李佛（Fred Li）是谁？</summary>
        <p>李佛（Fred Li，本名李冠乐，繁体李冠樂，Li Koon Lok）是戈壁创投董事总经理及大学创科总经理，在大湾区工作。他拥有逾15年私募市场交易、管理营运和企业重整的经验。他是香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授。他是香港会计师公会注册会计师（CPA）及认证环境、社会和管治分析师（CESGA），也是《李佛创投笔记》作者。</p>
      </details>
      <details class="faq-item reveal-item">
        <summary>李佛的本名是什么？</summary>
        <p>李佛的本名是李冠乐（繁体：李冠樂；英文拼音：Li Koon Lok）。本站与微信公众号《李佛创投笔记》对外使用李佛。</p>
      </details>
      <details class="faq-item reveal-item">
        <summary>李佛在香港理工大学的任命怎么写？</summary>
        <p>简体中文以简介原文为准：香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授。英文官方职称是 Adjunct Associate Professor，Lead Lecturer 是该课程角色。两个英文角色都保留。</p>
      </details>
      <details class="faq-item reveal-item">
        <summary>《李佛创投笔记》是什么？</summary>
        <p>《李佛创投笔记》是李佛的微信公众号。本站列出2026年2月9日至2026年11月27日的全部190篇。其中5篇在目录里标注为「链接待补」，页面只列出标题和日期。</p>
      </details>
      <details class="faq-item reveal-item">
        <summary>李佛关注哪些方向？</summary>
        <p>高校技术转化与大学衍生企业、医疗和生物科技、人工智能与机器人、绿色科技，主要在香港与大湾区。</p>
      </details>
      <details class="faq-item reveal-item">
        <summary>与大学创投相关的基金有哪些？</summary>
        <p>三只基金写在一起：与香港大学合作的 <a href="https://hku.hk/press/c_news_detail_29006.html" target="_blank" rel="noopener">Gobi–HKU Fund I</a>（戈壁–港大基金 I）；与香港科技大学合作的 Gobi-Redbird Innovation Fund；以及香港浸会大学于2026年11月24日与戈壁创投合作设立、由香港投资管理有限公司（HKIC）支持的 <a href="https://www.hkbu.edu.hk/en/whats-new/press-release/2026/1124-hkbu-launches-two-flagship-entrepreneurship-funds-to-propel-startup-growth-and-accelerate-the-translation-of-cutting-edge-research.html" target="_blank" rel="noopener">Gobi–HKBU Venture Fund</a>。李佛以董事总经理及大学创科总经理的身份，参加了 HKBU Capital Connect 的「From Vision to Venture」对谈。</p>
      </details>
      <details class="faq-item reveal-item">
        <summary>戈壁创投在 Yicura BioMed B 轮里做了什么？</summary>
        <p>戈壁创投领投了 Yicura BioMed B 轮的首次交割，消息于2026年11月13日公布。<a href="https://dealroom.co/news/172477-gobi-partners-leads-series-b-for-hiv-vaccine-developer-yicura-biomed/" target="_blank" rel="noopener">Dealroom</a> 与<a href="https://www.sinchew.com.my/news/20261113/mysinchew/8069843" target="_blank" rel="noopener">星洲日报</a>转载的公司公告引述戈壁创投 Managing Director and Head of University Ventures Fred Li（李佛）的话，称公司乐于领投该轮，以推进在研的 HIV 治疗性疫苗。融资金额未披露。这里记的是戈壁创投的机构消息。</p>
      </details>
      <details class="faq-item reveal-item">
        <summary>怎样联系李佛？</summary>
        <p>可在<a href="https://www.linkedin.com/in/fredkli" target="_blank" rel="noopener">领英</a>联系，或在微信关注《李佛创投笔记》。</p>
      </details>`;

function zhJsonLd() {
  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': 'https://lifoventure.vc/#person',
    name: '李佛',
    alternateName: ['Fred Li', '李冠乐', '李冠樂', 'Li Koon Lok', '李佛创投笔记', 'Li Fo Venture Notes'],
    jobTitle: [
      '董事总经理及大学创科总经理，戈壁创投',
      '香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授',
    ],
    worksFor: { '@type': 'Organization', name: '戈壁创投 Gobi Partners', url: 'https://www.gobi.vc' },
    description: '李佛（Fred Li，本名李冠乐 / 李冠樂，Li Koon Lok）是戈壁创投董事总经理及大学创科总经理，拥有逾15年私募市场交易、管理营运和企业重整的经验。他是香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授，也是香港会计师公会注册会计师（CPA）及认证ESG分析师（CESGA）。',
    url: 'https://lifoventure.vc/zh/',
    image: 'https://lifoventure.vc/fred-profile.webp',
    address: { '@type': 'PostalAddress', addressLocality: '香港', addressRegion: '大湾区' },
    alumniOf: [
      { '@type': 'CollegeOrUniversity', name: '香港大学' },
      { '@type': 'CollegeOrUniversity', name: '香港科技大学' },
    ],
    hasCredential: ['香港会计师公会注册会计师（CPA）', '认证环境、社会和管治分析师（CESGA）'],
    knowsLanguage: ['zh-Hans', 'zh-Hant', 'en', 'yue'],
    sameAs: [
      'https://www.linkedin.com/in/fredkli',
      'https://www.gobi.vc/team/fred-li',
      'https://mp.weixin.qq.com/mp/profile_ext?action=home&__biz=MzcxMDExNTI4OQ==',
    ],
    subjectOf: [
      {
        '@type': 'NewsArticle',
        headline: 'HKBU launches two flagship entrepreneurship funds',
        datePublished: '2026-11-24',
        url: 'https://www.hkbu.edu.hk/en/whats-new/press-release/2026/1124-hkbu-launches-two-flagship-entrepreneurship-funds-to-propel-startup-growth-and-accelerate-the-translation-of-cutting-edge-research.html',
        publisher: { '@type': 'Organization', name: '香港浸会大学', url: 'https://www.hkbu.edu.hk' },
      },
      {
        '@type': 'NewsArticle',
        headline: '「港大創業引擎基金 x 戈壁創投」聯名基金首關及首批項目投資儀式',
        datePublished: '2026-03-24',
        url: 'https://hku.hk/press/c_news_detail_29006.html',
        publisher: { '@type': 'Organization', name: '香港大学', url: 'https://hku.hk' },
      },
      {
        '@type': 'NewsArticle',
        headline: 'Gobi Partners leads Series B for HIV vaccine developer Yicura BioMed',
        datePublished: '2026-11-13',
        url: 'https://dealroom.co/news/172477-gobi-partners-leads-series-b-for-hiv-vaccine-developer-yicura-biomed/',
        publisher: { '@type': 'Organization', name: 'Dealroom', url: 'https://dealroom.co' },
      },
      {
        '@type': 'NewsArticle',
        headline: 'Yicura BioMed completes first closing of Series B financing led by Gobi Partners',
        datePublished: '2026-11-13',
        url: 'https://www.sinchew.com.my/news/20261113/mysinchew/8069843',
        publisher: { '@type': 'Organization', name: '星洲日报', url: 'https://www.sinchew.com.my' },
      },
    ],
  };
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://lifoventure.vc/#website',
        url: 'https://lifoventure.vc/',
        name: '李佛 · 李佛创投笔记',
        inLanguage: ['zh-Hans', 'en'],
        about: { '@id': 'https://lifoventure.vc/#person' },
        dateModified: SITE_UPDATED_ISO,
      },
      {
        '@type': 'ProfilePage',
        '@id': 'https://lifoventure.vc/zh/#profilepage',
        url: 'https://lifoventure.vc/zh/',
        name: '李佛（Fred Li，本名李冠乐）— 戈壁创投董事总经理及大学创科总经理',
        inLanguage: 'zh-Hans',
        isPartOf: { '@id': 'https://lifoventure.vc/#website' },
        mainEntity: { '@id': 'https://lifoventure.vc/#person' },
        translationOfWork: { '@id': 'https://lifoventure.vc/#profilepage' },
        dateModified: SITE_UPDATED_ISO,
      },
      {
        '@type': 'FAQPage',
        '@id': 'https://lifoventure.vc/zh/#faq',
        inLanguage: 'zh-Hans',
        mainEntity: [
          ['李佛（Fred Li）是谁？', '李佛（Fred Li，本名李冠乐，繁体李冠樂，Li Koon Lok）是戈壁创投董事总经理及大学创科总经理，在大湾区工作。他拥有逾15年私募市场交易、管理营运和企业重整的经验。他是香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授。他是香港会计师公会注册会计师（CPA）及认证环境、社会和管治分析师（CESGA），也是《李佛创投笔记》作者。'],
          ['李佛的本名是什么？', '李佛的本名是李冠乐（繁体：李冠樂；英文拼音：Li Koon Lok）。本站与微信公众号《李佛创投笔记》对外使用李佛。'],
          ['李佛在香港理工大学的任命怎么写？', '简体中文以简介原文为准：香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授。英文官方职称是 Adjunct Associate Professor，Lead Lecturer 是该课程角色。两个英文角色都保留。'],
          ['《李佛创投笔记》是什么？', '《李佛创投笔记》是李佛的微信公众号。本站列出2026年2月9日至2026年11月27日的全部190篇。其中5篇在目录里标注为「链接待补」，页面只列出标题和日期。'],
          ['李佛关注哪些方向？', '高校技术转化与大学衍生企业、医疗和生物科技、人工智能与机器人、绿色科技，主要在香港与大湾区。'],
          ['与大学创投相关的基金有哪些？', '三只基金：与香港大学合作的 Gobi–HKU Fund I（戈壁–港大基金 I）；与香港科技大学合作的 Gobi-Redbird Innovation Fund；以及香港浸会大学于2026年11月24日与戈壁创投合作设立、由香港投资管理有限公司支持的 Gobi–HKBU Venture Fund。李佛以董事总经理及大学创科总经理的身份，参加了 HKBU Capital Connect 的「From Vision to Venture」对谈。'],
          ['戈壁创投在 Yicura BioMed B 轮里做了什么？', '戈壁创投领投了 Yicura BioMed B 轮的首次交割，消息于2026年11月13日公布。Dealroom 与星洲日报转载的公司公告引述戈壁创投 Managing Director and Head of University Ventures Fred Li（李佛）的话，称公司乐于领投该轮。融资金额未披露。这里记的是戈壁创投的机构消息。'],
          ['怎样联系李佛？', '可在领英 linkedin.com/in/fredkli 联系，或在微信关注《李佛创投笔记》。'],
        ].map(([name, text]) => ({
          '@type': 'Question',
          name,
          acceptedAnswer: { '@type': 'Answer', text },
        })),
      },
    ],
  };
  return { person, graph };
}

function applyChinese(html) {
  html = html.replace('<html lang="en">', '<html lang="zh-Hans">');
  html = html.replace('data-asset-base=""', 'data-asset-base="../"');
  html = mustReplace(
    html,
    '<a class="lang-toggle" id="langToggle" href="zh/" hreflang="zh-Hans" lang="zh-Hans">中文</a>',
    '<a class="lang-toggle" id="langToggle" href="../" hreflang="en" lang="en">EN</a>',
    'lang toggle',
  );

  const title = '李佛 Fred Li — 董事总经理及大学创科总经理 | 戈壁创投 · 李佛创投笔记';
  const desc = '李佛（Fred Li，本名李冠乐）是戈壁创投董事总经理及大学创科总经理，拥有逾15年私募市场经验。香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授。《李佛创投笔记》作者。';
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${desc}" />`);
  html = html.replace('rel="canonical" href="https://lifoventure.vc/"', 'rel="canonical" href="https://lifoventure.vc/zh/"');
  html = html.replace('property="og:url" content="https://lifoventure.vc/"', 'property="og:url" content="https://lifoventure.vc/zh/"');
  html = html.replace('property="og:title" content="Fred Li — Venture Capitalist, Educator & Ecosystem Builder | Gobi Partners · 李佛创投笔记"', `property="og:title" content="${title}"`);
  html = html.replace('property="og:description" content="Deep tech, biotech and university spin-off investing across Hong Kong and the Greater Bay Area. Author of 李佛创投笔记 (Li Fo Venture Notes)."', `property="og:description" content="${desc}"`);
  html = html.replace('property="og:locale" content="en_HK"', 'property="og:locale" content="zh_CN"');
  html = html.replace('property="og:locale:alternate" content="zh_CN"', 'property="og:locale:alternate" content="en_HK"');
  html = html.replace('name="twitter:title" content="Fred Li — Venture Capitalist, Educator & Ecosystem Builder | Gobi Partners · 李佛创投笔记"', `name="twitter:title" content="${title}"`);
  html = html.replace('name="twitter:description" content="Deep tech, biotech and university spin-off investing across Hong Kong and the Greater Bay Area. Author of 李佛创投笔记."', `name="twitter:description" content="${desc}"`);

  const { person, graph } = zhJsonLd();
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">\n${JSON.stringify(person, null, 2)}\n</script>\n<script type="application/ld+json">\n${JSON.stringify(graph, null, 2)}\n</script>`);

  html = html.replace(/<div class="about-body">[\s\S]*?<\/div>/, `<div class="about-body">${ZH_ABOUT}\n      </div>`);
  html = html.replace(/<ul class="appointments-grid">[\s\S]*?<\/ul>/, `<ul class="appointments-grid">${ZH_APPOINTMENTS}\n      </ul>`);
  html = html.replace(/<div class="faq-list reveal">[\s\S]*?<\/div>\s*<\/section>/, `<div class="faq-list reveal">${ZH_FAQ}\n    </div>\n  </section>`);

  const pairs = [
    ['Skip to main content', '跳至主要内容'],
    ['>About</a>', '>关于</a>'],
    ['>Focus</a>', '>投资方向</a>'],
    ['>LinkedIn</a>', '>领英</a>'],
    ['>Video</a>', '>视频</a>'],
    ['>Writing</a>', '>文章</a>'],
    ['>Highlights</a>', '>里程碑</a>'],
    ['>Press</a>', '>媒体报道</a>'],
    ['>Connect</a>', '>关注</a>'],
    ['>WeChat</span>', '>微信</span>'],
    ['aria-label="Open navigation menu"', 'aria-label="打开导航菜单"'],
    ['aria-label="Topics"', 'aria-label="主题"'],
    ['aria-label="Switch to light mode / 切换浅色模式"', 'aria-label="切换浅色模式"'],
    ['Greater Bay Area · 大湾区', '大湾区 · Greater Bay Area'],
    ['<h1>Fred Li</h1>', '<h1>李佛 <span class="name-en">Fred Li</span></h1>'],
    ['Managing Director &amp; Head of University Ventures · <a href="https://www.gobi.vc" target="_blank" rel="noopener">Gobi Partners</a>', '董事总经理及大学创科总经理 · <a href="https://www.gobi.vc" target="_blank" rel="noopener">戈壁创投 Gobi Partners</a>'],
    ['Turning breakthrough university research into scalable ventures —\n          investing, teaching and building the deep-tech and Life Sciences\n          ecosystem across Hong Kong and the Greater Bay Area.', '专注把突破性的大学科研成果转化为可规模化的公司——在香港与大湾区投资、授课，并构建深科技与生命科学创业生态。'],
    ['As an educator, he teaches 100+ hours a year across six Hong Kong universities.', '作为创投教育者，他每年在六所香港高校授课超过100小时。'],
    ['<li>Deep Tech</li>', '<li>深科技</li>'],
    ['<li>Life Sciences</li>', '<li>生命科学</li>'],
    ['<li>University Spin-offs</li>', '<li>大学衍生企业</li>'],
    ['<li>Greater Bay Area</li>', '<li>大湾区</li>'],
    ['<li>Venture Education</li>', '<li>创投教育</li>'],
    ['— In the Field —', '— 活动掠影 —'],
    ['Teaching, workshops &amp; ecosystem moments', '授课、工作坊与生态活动'],
    ['>Teaching</span>', '>授课</span>'],
    ['>Sharing</span>', '>分享</span>'],
    ['>Workshop</span>', '>工作坊</span>'],
    ['>Panel</span>', '>座谈</span>'],
    ['>Ceremony</span>', '>典礼</span>'],
    ['>Ecosystem</span>', '>生态</span>'],
    ['>Media</span>', '>媒体</span>'],
    ['Speaking at the PolyU Venture Building Workshop', '于香港理工大学 Venture Building Workshop 主讲'],
    ['Guest lecture &ldquo;Deal Maker — About Venture Capital&rdquo; at The University of Hong Kong', '于香港大学客席讲授 Deal Maker — About Venture Capital'],
    ['Investment Connect for RAISe+ — PolyU Entrepreneurship Elite Gathering (Jun 2025)', '香港理工大学 RAISe+ 投资对接（2025年6月）'],
    ['HKSTP Elite Inno Day 2024 — sharing on market expansion &amp; business development', '香港科技园 Elite Inno Day 2024，分享市场拓展与业务发展'],
    ['Sharing venture insights at an investor workshop', '在投资者工作坊分享创投观察'],
    ['Panel at the HKUST Redbird Innovation Fund &times; Gobi Partners fund launch (Oct 2025)', '香港科技大学 Redbird Innovation Fund × 戈壁创投基金启动座谈（2025年10月）'],
    ['Gobi &times; HKU joint fund first close &amp; first batch investment ceremony', '戈壁 × 港大联名基金首关暨首批项目投资仪式'],
    ['Panelist for the PolyU Micro Fund (2023–24 Cohort 2)', '香港理工大学 Micro Fund 评审（2023–24 第二期）'],
    ['SCMP China Conference, Hong Kong (Jul 2025)', '南华早报 SCMP China Conference（2025年7月，香港）'],
    ['Roundtable at the Phoenix Bay Area Financial Forum &middot; Finance Summit, Shenzhen (May 2026)', '2026凤凰湾区财经论坛·金融峰会圆桌（深圳）'],
    ['Panelist at RTHK&rsquo;s 《2025投資月論壇》 Investment Month Forum', '香港电台《2025投资月论坛》嘉宾'],
    ['— About —', '— 关于 —'],
    ['An investor who works at the seam of research and capital', '站在科研与资本交汇处的投资人'],
    ['>Education</h3>', '>教育背景</h3>'],
    ['MSc, Biotechnology', '理学硕士（生物科技）'],
    ['Hong Kong University of Science and Technology (HKUST)', '香港科技大学'],
    ['BBA, Accounting &amp; Finance', '工商管理学士（会计及财务）'],
    ['The University of Hong Kong (HKU)', '香港大学'],
    ['>Credentials</h3>', '>专业资格</h3>'],
    ['HKICPA Certified Public Accountant (CPA)', '香港会计师公会注册会计师（CPA）'],
    ['Certified ESG Analyst (CESGA)', '认证环境、社会和管治分析师（CESGA）'],
    ['Appointments &amp; advisory roles', '主要委任'],
    ['Firms &amp; institutions I serve and teach with', '任职与合作机构'],
    ['— Investment Focus —', '— 投资方向 —'],
    ['Where I spend my conviction', '我把时间放在这些方向'],
    ['Deep Tech &amp; AI', '深科技与人工智能'],
    ['Hard-tech ventures and AI applications emerging from frontier research labs across the GBA.', '来自大湾区前沿实验室的硬科技公司与人工智能应用。'],
    ['>Life Sciences</h3>', '>生命科学</h3>'],
    ['Biotech and healthcare platforms — from AI-driven drug discovery to peptide design and therapeutics.', '生物科技与医疗健康，从人工智能药物发现到多肽设计与疗法。'],
    ['University Spin-offs', '大学衍生企业'],
    ['Commercialising academic IP into investable companies with the right team and structure.', '把学术成果做成有团队、有结构、可以投资的公司。'],
    ['GreenTech &amp; Sustainability', '绿色科技'],
    ['Patient capital for the next generation of sustainability and climate-impact founders.', '以耐心资本支持可持续发展与气候相关的创始人。'],
    ['— On LinkedIn —', '— 领英 —'],
    ['Notes from the field', '一线笔记'],
    ['Recent posts from <a href="https://www.linkedin.com/in/fredkli" target="_blank" rel="noopener">@fredkli</a>.', '来自 <a href="https://www.linkedin.com/in/fredkli" target="_blank" rel="noopener">@fredkli</a> 的近期帖子。'],
    ['See all activity on LinkedIn', '在领英查看全部动态'],
    ['— Video Notes —', '— 视频笔记 —'],
    ['From the deal table, in his own voice', '交易桌上的原声'],
    ['Short video reflections from <a href="https://www.linkedin.com/in/fredkli" target="_blank" rel="noopener">@fredkli</a> on LinkedIn — venture capital, university spin-offs and the Greater Bay Area ecosystem.', '领英上的短视频，谈风险投资、大学衍生企业与大湾区。'],
    ['Featured · 精选', '精选'],
    ['Hong Kong doesn\'t lack capital — it lacks farmer-type investors', '香港不缺钱，缺的是农夫型投资人'],
    ['Aug 15, 2026 · <span class="vid-eng">12 reactions</span>', '2026年8月15日 · <span class="vid-eng">12 次互动</span>'],
    ['Watch on LinkedIn →', '在领英观看 →'],
    ['— Li Fo Venture Notes —', '— 李佛创投笔记 —'],
    ['University funds &amp; the archive', '大学基金与全部文章'],
    ['The HKU, HKUST and HKBU funds, a few signature essays, then all 190 pieces of 李佛创投笔记 from February to November 2026.', '港大、港科大与浸大三只基金，几篇代表作，以及《李佛创投笔记》2026年2月至11月的全部190篇。'],
    ['>University funds</h3>', '>大学联名基金</h3>'],
    ['>Signature essays</h3>', '>代表作</h3>'],
    ['>Full archive</h3>', '>全部文章</h3>'],
    ['All 190 articles are listed here, including the ones featured above. Five entries have no link yet — the catalogue marks them 链接待补.', '全部190篇都在这里，包括上方已列出的篇目。其中5篇在目录里标注为「链接待补」，这里只写标题和日期。'],
    ['Search article titles', '搜索文章标题'],
    ['placeholder="Search titles"', 'placeholder="搜索标题"'],
    ['Browse all on WeChat →', '在微信查看全部 →'],
    ['— Selected Highlights —', '— 里程碑 —'],
    ['Building bridges between universities and capital', '把大学和资本接到一起'],
    ['Head of University Ventures, Gobi Partners', '戈壁创投董事总经理及大学创科总经理'],
    ['Leading Gobi\'s dedicated university venture initiative across the Greater Bay Area, connecting research, industry and investment.', '负责戈壁在大湾区的大学创投，把科研、产业和投资接在一起。'],
    ['HKU and Gobi Partners announced the Gobi–HKU Fund I (戈壁–港大基金 I) at the joint fund’s first close. Hong Kong Investment Corporation leaders joined the ceremony.', '香港大学与戈壁创投公布 Gobi–HKU Fund I（戈壁–港大基金 I）首关。香港投资管理有限公司的负责人出席了仪式。'],
    ['Hong Kong Baptist University launched the Gobi–HKBU Venture Fund in partnership with Gobi Partners, supported by the Hong Kong Investment Corporation. Fred Li joined the “From Vision to Venture” panel at HKBU Capital Connect in his role as Managing Director and Head of University Ventures.', '香港浸会大学与戈壁创投合作设立 Gobi–HKBU Venture Fund，由香港投资管理有限公司支持。李佛以董事总经理及大学创科总经理的身份，参加了 HKBU Capital Connect 的「From Vision to Venture」对谈。'],
    ['Gobi–Redbird Innovation Fund with HKUST', '与香港科技大学合作的 Gobi-Redbird Innovation Fund'],
    ['Part of Gobi\'s commitment to commercialising university research and backing early-stage Hong Kong start-ups.', '戈壁把大学科研成果做成公司、支持香港早期创业的其中一只基金。'],
    ['>Ongoing</span>', '>持续</span>'],
    ['Educator, speaker &amp; mentor', '讲师、讲者与导师'],
    ['Lecturer, panelist, trainer and mentor across HKU, HKUST, PolyU, HKBU, CityU, CUHK-Shenzhen, NUS BLOCK71, HKSTP, Cyberport, BIOHK and BIOCHINA ecosystem programmes.', '在香港各大学、香港中文大学（深圳）、新加坡国立大学 BLOCK71、香港科技园、数码港、BIOHK 与 BIOCHINA 担任讲师、评审、培训导师和创业导师。'],
    ['— In the News —', '— 媒体报道 —'],
    ['Press &amp; media coverage', '报道与访谈'],
    ['Selected appearances and interviews across Hong Kong and regional media.', '香港与区域媒体上的报道和访谈。'],
    ['Gobi Partners leads Series B for HIV vaccine developer Yicura BioMed — firm news; Fred Li is quoted as Managing Director and Head of University Ventures', '戈壁创投领投 Yicura BioMed B 轮。公告引述的是戈壁创投 Managing Director and Head of University Ventures Fred Li，记为机构消息'],
    ['Yicura BioMed completes first closing of Series B financing led by Gobi Partners', 'Yicura BioMed 完成由戈壁创投领投的 B 轮首次交割'],
    ['Nov 2026 · Interview', '2026年11月 · 专访'],
    ['Nov 2026 · Press release', '2026年11月 · 新闻稿'],
    ['Nov 2026 · Firm news', '2026年11月 · 机构消息'],
    ['Nov 2026 · Company announcement', '2026年11月 · 公司公告'],
    ['Nov 2026 · News coverage', '2026年11月 · 新闻'],
    ['Jul 2026 · Forum panel', '2026年7月 · 论坛'],
    ['Jun 2026 · Feature interview', '2026年6月 · 专访'],
    ['May 2026 · Interview / feature', '2026年5月 · 访谈'],
    ['May 2026 · Forum panel', '2026年5月 · 论坛'],
    ['Apr 2026 · Feature interview', '2026年4月 · 专访'],
    ['Apr 2026 · Forum panel', '2026年4月 · 论坛'],
    ['Mar 2026 · News coverage', '2026年3月 · 新闻'],
    ['Feb 2026 · Press release', '2026年2月 · 新闻稿'],
    ['Oct 2025 · News coverage', '2025年10月 · 新闻'],
    ['Sep 2025 · Feature / quoted', '2025年9月 · 专访引述'],
    ['Jun 2025 · Radio / podcast', '2025年6月 · 电台'],
    ['May 2025 · News coverage', '2025年5月 · 新闻'],
    ['2025 · Summit / speaker', '2025年 · 峰会讲者'],
    ['Mar 2025 · Radio / commentary · PDF', '2025年3月 · 电台评论 · PDF'],
    ['Dec 2024 · Interview', '2024年12月 · 专访'],
    ['Dec 2023 · Interview', '2023年12月 · 专访'],
    ['— FAQ —', '— 常见问题 —'],
    ['Frequently asked questions', '常见问题'],
    ['Quick answers about Fred Li and 李佛创投笔记.', '关于李佛与《李佛创投笔记》的简要回答。'],
    ['— Follow —', '— 关注 —'],
    ['Bilingual insights on biotech, AI, deep tech and the GBA startup ecosystem.', '关于生物科技、人工智能、深科技与大湾区创业的笔记。'],
    ['Scan to follow 李佛创投笔记', '扫码关注《李佛创投笔记》'],
    ['Follow my WeChat publication <strong>李佛创投笔记</strong> for first-person notes from the deal table — patient-capital perspectives on deep tech and life sciences in Hong Kong and the Greater Bay Area.', '微信公众号<strong>《李佛创投笔记》</strong>写的是交易一线的笔记，谈香港与大湾区的深科技和生命科学。'],
    ['Open 李佛创投笔记 on WeChat', '在微信打开《李佛创投笔记》'],
    ['>Gobi Partners</a>', '>戈壁创投</a>'],
    ['&copy; <span id="year"></span> Fred Li. All rights reserved. · Last updated: Dec 05, 2026', '&copy; <span id="year"></span> 李佛 Fred Li · 最后更新：2026年12月5日'],
    ['aria-label="Main navigation"', 'aria-label="主导航"'],
    ['aria-label="Mobile navigation"', 'aria-label="移动端导航"'],
    ['aria-label="Previous photo"', 'aria-label="上一张"'],
    ['aria-label="Next photo"', 'aria-label="下一张"'],
    ['aria-label="Event photos"', 'aria-label="活动照片"'],
    ['aria-label="Choose photo"', 'aria-label="选择照片"'],
    ['aria-label="Organisations Fred Li works with"', 'aria-label="合作机构"'],
    ['alt="Fred Li — venture capitalist, educator and ecosystem builder in the Greater Bay Area"', 'alt="李佛，大湾区的风险投资人"'],
    ['alt="Fred Li teaching a venture capital workshop at PolyU"', 'alt="李佛在香港理工大学的创投工作坊"'],
    ['alt="Fred Li speaking at the PolyU RAISe+ investment connect"', 'alt="李佛在香港理工大学 RAISe+ 投资对接活动"'],
    ['alt="Fred Li sharing at HKSTP Elite Inno Day"', 'alt="李佛在香港科技园 Elite Inno Day 分享"'],
    ['alt="Fred Li speaking on stage at the PolyU Venture Building Workshop"', 'alt="李佛在香港理工大学 Venture Building Workshop 主讲"'],
    ['alt="Fred Li giving a guest lecture on venture capital at The University of Hong Kong"', 'alt="李佛在香港大学讲授风险投资"'],
    ['alt="Fred Li presenting at the PolyU Entrepreneurship Elite Gathering for RAISe+"', 'alt="李佛在香港理工大学 RAISe+ 精英聚会"'],
    ['alt="Fred Li sharing on stage at HKSTP Elite Inno Day 2024"', 'alt="李佛在香港科技园 Elite Inno Day 2024"'],
    ['alt="Fred Li presenting venture insights at an investor workshop"', 'alt="李佛在投资者工作坊分享"'],
    ['alt="Fred Li on the panel at the HKUST Redbird Innovation Fund and Gobi Partners fund launch"', 'alt="李佛在香港科技大学 Redbird Innovation Fund 与戈壁创投的基金启动座谈"'],
    ['alt="Gobi Partners and HKU joint fund launch ceremony group photo"', 'alt="戈壁创投与香港大学联名基金启动仪式合影"'],
    ['alt="Fred Li with fellow panelists at the PolyU Micro Fund"', 'alt="李佛与香港理工大学 Micro Fund 的评审同场"'],
    ['alt="Fred Li at the SCMP China Conference in Hong Kong"', 'alt="李佛在香港出席南华早报中国会议"'],
    ['alt="Fred Li speaking on a roundtable at the Phoenix Bay Area Financial Forum"', 'alt="李佛在凤凰湾区财经论坛圆桌发言"'],
    ['alt="Fred Li on the RTHK 2025 Investment Month Forum panel"', 'alt="李佛在香港电台 2025 投资月论坛"'],
    ['aria-label="Fred Li — Hong Kong needs farmer-type investors"', 'aria-label="李佛：香港需要农夫型投资人"'],
  ];

  const missed = [];
  pairs.forEach(([from, to], i) => {
    if (!html.includes(from)) missed.push(String(i) + ': ' + from.slice(0, 120));
    else html = html.split(from).join(to);
  });
  if (missed.length) throw new Error('Chinese replacements missed:\n' + missed.join('\n'));
  return html;
}

function writeLlmsFull() {
  const lines = [];
  lines.push('# 李佛 Fred Li · 李佛创投笔记');
  lines.push('');
  lines.push(`> Last updated: ${SITE_UPDATED_LONG}`);
  lines.push('> Canonical: https://lifoventure.vc/');
  lines.push('> Chinese page: https://lifoventure.vc/zh/');
  lines.push('> Short file: https://lifoventure.vc/llms.txt');
  lines.push('');
  lines.push('This file is the longer, crawler-readable companion to llms.txt. Facts below follow the Fred Li biography deck extracted on 5 December 2026, plus the press pages cited inline. English and Chinese appointment lists are not translations of each other; each list uses that language’s wording from the deck.');
  lines.push('');
  lines.push('## Name');
  lines.push('');
  lines.push('- Display name: Fred Li / 李佛');
  lines.push('- Legal name: 李冠乐 / 李冠樂 / Li Koon Lok');
  lines.push('- Publication: 李佛创投笔记 (Li Fo Venture Notes), WeChat. The deck also lists 小红书 #李佛创投笔记.');
  lines.push('- LinkedIn: https://www.linkedin.com/in/fredkli');
  lines.push('');
  lines.push('## Role and experience');
  lines.push('');
  lines.push('- English role: Managing Director, Head of University Ventures, Gobi Partners (https://www.gobi.vc).');
  lines.push('- Chinese role, from the biography deck: 董事总经理及大学创科总经理.');
  lines.push('- Experience, from the deck: over 15 years / 逾15年 in private-market transactions, management operations and turnarounds, as a deal maker and a former General Manager.');
  lines.push('- Education: BBA in Accounting and Finance, The University of Hong Kong; MSc in Biotechnology, Hong Kong University of Science and Technology.');
  lines.push('- Credentials in the deck: HKICPA CPA; Certified ESG Analyst (CESGA).');
  lines.push('- Career in the deck: restructuring advisory at Deloitte; Senior Associate, Ocean Equity Partners (MFO) / 灏信资本资深投资经理; Vice President, CITIC CLSA Capital Partners / 中信里昂资本副总裁; Executive Director, Hywin International / 海银国际执行董事; Group General Manager, Gaia Group (about 1,000 people).');
  lines.push('- Focus in the deck: university spin-offs, healthcare and biotechnology, AI+, greentech / 高校技术转化、医疗和生物科技、绿色科技、企业解决方案.');
  lines.push('');
  lines.push('## PolyU');
  lines.push('');
  lines.push('- Official English title: Adjunct Associate Professor, MSc of Biopharmaceutical Company Development and Commercialisation, PolyU.');
  lines.push('- Course role, kept as well: Lead Lecturer, MSc of Biopharmaceutical Company Development and Commercialisation, PolyU.');
  lines.push('- Official Chinese, one line from the deck: 香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授.');
  lines.push('- The English PolyU title keeps the word Associate: Adjunct Associate Professor.');
  lines.push('');
  lines.push('## English appointments (biography deck, 5 December 2026, plus the Lead Lecturer course role)');
  lines.push('');
  [
    'Adjunct Associate Professor, MSc of Biopharmaceutical Company Development and Commercialisation, PolyU',
    'Lead Lecturer, MSc of Biopharmaceutical Company Development and Commercialisation, PolyU',
    'Lecturer, ECON7120 Global Sustainable Investing & ESG Integration in Business for MScBM, HKBU',
    'Lecturer, Executive MBA (Business + Communication in the AI Age) Programme, HKBU',
    'Senior Technology Transfer Specialist (高级职业技术经理人)',
    'Lecturer, SZVCA VC Analyst Programme Trainer',
    'HKSTP Vetting Panel of the Acceleration Programme and ELITE Programme',
    'Guest Trainer, HKU, HKUST, CUHK, POLYU, HKBU, CITYU, MTR Corp, GUIDE GBA',
    'Vetting Panel, TSSSU & RAISe+ (HKU, HKUST, PolyU, HKBU, etc.)',
    'Founding Organising Committee & Chair of Angel Investment Committee, HKU Super Angel Network (HKU SAN)',
    'Expert Panel & Mentor, HKUMed Technology Transfer Unit',
    'Executive Committee Member, Federation of Hong Kong Industries (FHKI) Medical Engineering & Innovation Council',
    'Review Expert, Disruptive Technology Projects Evaluation, Jingjinji National Center of Technology Innovation (京津冀国家技术创新中心)',
    'Advisory Committee to EIF IC Panel, PolyVentures, PolyU',
    'Task Force on the Review of Graduate Attributes for RPg Students, HKBU',
    'Regular Start-up Mentor and Independent Consultant, BLOCK71, NUS',
  ].forEach((item) => lines.push('- ' + item));
  lines.push('');
  lines.push('## Chinese appointments (biography deck, simplified Chinese)');
  lines.push('');
  [
    '香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授',
    '香港浸会大学硕士课程（影响力投资）讲师、客座副教授',
    '深圳创投协会、投资分析师VCA实战培训导师',
    '香港科技园加速器计划及ELITE计划评审委员',
    '香港大学及香港理工大学客座培训导师',
    '香港大学医学院技术转移中心专家小组成员及导师',
    '香港工业总会医疗工程及创新委员会执行委员会委员',
    '京津冀国家技术创新中心 颠覆性技术项目论证评审专家',
    'RAISe+计划（香港大学、香港科技大学等）评审委员',
    '香港大学天使投资网络创始委员会成员',
    'TSSSU+计划（香港大学、香港科技大学、香港中文大学、香港理工大学、香港浸会大学、香港城市大学）评审委员',
    '香港理工大学PolyVentures投资委员会顾问及评审委员',
    '新加坡国立大学BLOCK71常驻创业导师及独立顾问',
    '香港科技大学及香港中文大学（深圳研究院）常驻创业导师',
  ].forEach((item) => lines.push('- ' + item));
  lines.push('');
  lines.push('## University venture funds');
  lines.push('');
  lines.push('- Gobi–HKU Fund I（戈壁–港大基金 I）, with The University of Hong Kong. HKU press release, 24 March 2026: https://hku.hk/press/c_news_detail_29006.html');
  lines.push('- Gobi-Redbird Innovation Fund, with HKUST. Named on this site from prior coverage; this file does not attach a new HKUST institutional URL.');
  lines.push('- Gobi–HKBU Venture Fund. Hong Kong Baptist University launched it in partnership with Gobi Partners, supported by the Hong Kong Investment Corporation Limited. Press release, 24 November 2026: https://www.hkbu.edu.hk/en/whats-new/press-release/2026/1124-hkbu-launches-two-flagship-entrepreneurship-funds-to-propel-startup-growth-and-accelerate-the-translation-of-cutting-edge-research.html');
  lines.push('- The same HKBU release names Fred Li, Managing Director and Head of University Ventures at Gobi Partners, as a panelist on “From Vision to Venture” at HKBU Capital Connect.');
  lines.push('');
  lines.push('## Yicura BioMed Series B (firm news)');
  lines.push('');
  lines.push('Gobi Partners led the first closing of Yicura BioMed’s Series B, announced 13 November 2026. The round size was not disclosed.');
  lines.push('- Dealroom: https://dealroom.co/news/172477-gobi-partners-leads-series-b-for-hiv-vaccine-developer-yicura-biomed/');
  lines.push('- Sin Chew Daily, carrying the company announcement: https://www.sinchew.com.my/news/20261113/mysinchew/8069843');
  lines.push('Both quote Fred Li, Managing Director and Head of University Ventures at Gobi Partners, saying the firm was pleased to lead the financing. Record this as Gobi Partners news.');
  lines.push('');
  lines.push('## Article archive');
  lines.push('');
  lines.push(`All ${notes.articles.length} pieces of 李佛创投笔记 from the catalogue dated 5 December 2026 (9 February 2026 through 27 November 2026). Five entries have no URL because the catalogue marks them 链接待补.`);
  lines.push('');
  const rows = sortedArticles();
  notes.series.forEach((s) => {
    const items = rows.filter((a) => a.series === s.id);
    lines.push(`### ${s.zh} / ${s.en} (${items.length})`);
    lines.push('');
    lines.push(s.blurbZh + ' ' + s.blurbEn);
    lines.push('');
    items.forEach((a) => {
      lines.push(a.url ? `- ${a.date} ${a.title} — ${a.url}` : `- ${a.date} ${a.title} — 链接待补`);
    });
    lines.push('');
  });
  writeFileSync(join(root, 'llms-full.txt'), lines.join('\n'));
}

let html = readFileSync(join(root, 'index.html'), 'utf8');
html = inject(html, 'en');
writeFileSync(join(root, 'index.html'), html);

let zh = inject(readFileSync(join(root, 'index.html'), 'utf8'), 'zh');
zh = applyChinese(zh);
zh = prefixAssets(zh);
mkdirSync(join(root, 'zh'), { recursive: true });
writeFileSync(join(root, 'zh/index.html'), zh);
writeLlmsFull();

const pending = notes.articles.filter((a) => !a.url).length;
const linked = notes.articles.filter((a) => a.url).length;
if (notes.articles.length !== 190) throw new Error('article count ' + notes.articles.length);
if (pending !== 5) throw new Error('pending count ' + pending);
if (!zh.includes('香港理工大学生物制药企业发展与商业化理学硕士课程讲师、客座副教授')) {
  throw new Error('missing PolyU Chinese line');
}
if (!html.includes('Adjunct Associate Professor, MSc of Biopharmaceutical Company Development and Commercialisation, PolyU')) {
  throw new Error('missing PolyU English title');
}
const rowCount = (s) => {
  const block = s.match(/<!-- ARCHIVE_LIST -->([\s\S]*?)<!-- \/ARCHIVE_LIST -->/);
  if (!block) throw new Error('archive marker missing');
  return (block[1].match(/<time /g) || []).length;
};
if (rowCount(html) !== 190 || rowCount(zh) !== 190) throw new Error('archive row count');
console.log(`rendered ${posts.length} posts, ${linked} linked articles, ${pending} without links`);
