// COST Action sayfalarını okuyup STSM / hibe çağrılarını ve hibe sayfalarındaki değişiklikleri bulur.
import { parseHTML } from "linkedom";
import { createHash } from "node:crypto";

export const UA = "Mozilla/5.0 (compatible; COST-STSM-Radar/1.0; personal research alert bot)";

// --- Çağrı türleri ---------------------------------------------------------
const TYPES = [
  ["STSM", /\b(stsms?|short[\s-]*term\s+scientific\s+missions?)\b/i],
  ["Konferans hibesi", /\b(conference\s+grants?|itc\s*cg|itc\s+conference|yri\s+conference|dissemination\s+conference)\b/i],
  ["Sanal hareketlilik", /\b(virtual\s+mobility|vmg|virtual\s+networking\s+support)\b/i],
  ["Eğitim okulu", /\b(training\s+schools?|summer\s+schools?|winter\s+schools?)\b/i],
  ["Hibe çağrısı", /\b(grant\s+(call|period|awarding)|call\s+for\s+(grants?|applications?|participants?|trainees|stsms?)|funding\s+opportunit(y|ies)|open\s+call\s+for)\b/i]
];
export const CALL_RE = new RegExp(TYPES.map(([, r]) => r.source).join("|"), "i");
// "Bu bir çağrı" diyebilmek için ek işaret: son tarih, başvuru dili ya da açık çağrı ifadesi
const CALLISH_RE = /\b(call|deadline|apply|applications?\s+(are\s+)?(now\s+)?open|now\s+open|open\s+until|submit|submission|closes?|cut[\s-]*off|until\s+funds|first[\s-]come)\b/i;
// COST'un yeni Action önerme çağrısı (Open Call) gibi bize ait olmayan genel sayfalar
const IGNORE_URL_RE = /cost\.eu\/(opencall|open-call|funding\/open-call|how-to-apply|about|who-is-who|cost-actions-event\/browse|work-with-us|vacancies|procurement)/i;
const IGNORE_TEXT_RE = /\b(open call for (new )?cost actions|propose a cost action|collection date)\b/i;

export function classify(text){
  for(const [name, re] of TYPES) if(re.test(text)) return name;
  return "Hibe çağrısı";
}

// --- Tarih okuma ------------------------------------------------------------
const MONTHS = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12,
  oca:1,şub:2,sub:2,mart:3,nis:4,mayıs:5,haz:6,tem:7,ağu:8,agu:8,eyl:9,eki:10,kas:11,ara:12};
const MON = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|ocak|şubat|subat|mart|nisan|mayıs|haziran|temmuz|ağustos|agustos|eylül|eylul|ekim|kasım|kasim|aralık|aralik)";
const monthNum = m => { m = m.toLowerCase(); return MONTHS[m] || MONTHS[m.slice(0,4)] || MONTHS[m.slice(0,3)] || null; };
const iso = (y, m, d) => {
  y = +y; m = +m; d = +d;
  if(!(y >= 2020 && y <= 2040 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if(dt.getUTCMonth() !== m - 1) return null;
  return dt.toISOString().slice(0, 10);
};

export function findDates(text){
  const out = [];
  const add = (i, v) => { if(v) out.push({index: i, iso: v}); };
  let m;
  const r1 = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MON}\\.?,?\\s+(\\d{4})\\b`, "gi");
  while((m = r1.exec(text))) add(m.index, iso(m[3], monthNum(m[2]), m[1]));
  const r2 = new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "gi");
  while((m = r2.exec(text))) add(m.index, iso(m[3], monthNum(m[1]), m[2]));
  const r3 = /\b(20\d{2})-(\d{2})-(\d{2})\b/g;
  while((m = r3.exec(text))) add(m.index, iso(m[1], m[2], m[3]));
  const r4 = /\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/g; // Avrupa biçimi: gün.ay.yıl
  while((m = r4.exec(text))) add(m.index, iso(m[3], m[2], m[1]));
  return out.sort((a, b) => a.index - b.index);
}

const DEADLINE_RE = /\b(deadline|due|closes?|closing|until|by|before|no later than|submit(?:ted)?\s+by|apply\s+by|cut[\s-]*off|son\s+başvuru|son\s+tarih)\b/gi;
export function findDeadline(text){
  const dates = findDates(text);
  if(!dates.length) return null;
  let m; DEADLINE_RE.lastIndex = 0;
  while((m = DEADLINE_RE.exec(text))){
    const near = dates.find(d => d.index >= m.index && d.index - m.index <= 70);
    if(near) return near.iso;
  }
  // "30 June 2026 (deadline)" gibi tarih önce geliyorsa
  for(const d of dates){
    const after = text.slice(d.index, d.index + 45);
    if(/deadline|closing/i.test(after)) return d.iso;
  }
  return null;
}

export function findAmount(text){
  const m = text.match(/(?:€|eur(?:o|os)?)\s?(\d{1,2}[.,\s]?\d{3}|\d{3,4})(?:[.,]00)?|(\d{1,2}[.,\s]?\d{3}|\d{3,4})(?:[.,]00)?\s?(?:€|eur(?:o|os)?)\b/i);
  if(!m) return null;
  const n = parseInt(String(m[1] || m[2]).replace(/[.,\s]/g, ""), 10);
  return n >= 100 && n <= 20000 ? n : null;
}

// --- Yardımcılar -------------------------------------------------------------
export const sha = s => createHash("sha1").update(s).digest("hex");
const clean = s => String(s || "").replace(/\s+/g, " ").trim();
export const todayISO = () => new Date().toISOString().slice(0, 10);
export function daysLeft(isoDate, today = todayISO()){
  if(!isoDate) return null;
  return Math.round((Date.parse(isoDate) - Date.parse(today)) / 864e5);
}
function absUrl(href, base){
  try{ const u = new URL(href, base); u.hash = u.hash && u.hash.length > 1 ? u.hash : ""; return u.href; }catch{ return null; }
}
const hrefWords = href => { try{ return decodeURIComponent(href).replace(/[-_/.%+]+/g, " "); }catch{ return href.replace(/[-_/.%+]+/g, " "); } };
const WEAK_LINK_TEXT = /^(here|click here|read more|more|link|apply|apply here|download|pdf|details|info|this page|website|see more|learn more|→|»)$/i;

// textContent blok öğeleri arasına boşluk koymaz ("GrantsCA24140"); bu yüzden kendi metin çıkarıcımız var
const BLOCK_TAGS = new Set(["P","DIV","LI","UL","OL","H1","H2","H3","H4","H5","H6","TD","TH","TR","TABLE","BR","ARTICLE","SECTION","HEADER","FOOTER","DD","DT","DL","BLOCKQUOTE","FIGCAPTION","SUMMARY","DETAILS","NAV","ASIDE","MAIN","FORM","OPTION","HR"]);
export function textOf(node){
  if(!node) return "";
  if(node.nodeType === 3) return node.nodeValue || "";
  if(node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) return "";
  let out = "";
  for(const ch of node.childNodes){
    const block = ch.nodeType === 1 && BLOCK_TAGS.has(ch.tagName);
    out += block ? " " + textOf(ch) + " " : textOf(ch);
  }
  return out;
}

const BLOCK_SEL = "h1,h2,h3,h4,h5,h6,p,li,td,dd,dt,blockquote,figcaption,summary,.card,.news-item,article";
function blocksOf(document){
  const seen = new Set(), out = [];
  for(const el of document.querySelectorAll(BLOCK_SEL)){
    // Kendi içinde başka blok taşıyan büyük kapları (article, .card) sadece küçükse al
    const inner = el.querySelector && el.querySelector("p,li,h1,h2,h3,h4,h5,h6,td");
    const text = clean(textOf(el));
    if(!text || text.length < 6) continue;
    if(inner && text.length > 600) continue;
    if(text.length > 1500) continue;
    if(seen.has(text)) continue;
    seen.add(text);
    out.push({el, text, tag: el.tagName.toLowerCase()});
  }
  return out;
}
function headingBefore(el){
  // En yakın önceki başlığı bul (kardeşlerde ve atalarda geriye doğru)
  let node = el;
  for(let depth = 0; node && depth < 8; depth++){
    let sib = node.previousElementSibling;
    while(sib){
      if(/^H[1-6]$/.test(sib.tagName)) return clean(textOf(sib));
      const h = sib.querySelectorAll ? sib.querySelectorAll("h1,h2,h3,h4,h5,h6") : [];
      if(h.length) return clean(textOf(h[h.length - 1]));
      sib = sib.previousElementSibling;
    }
    node = node.parentElement;
  }
  return "";
}

// --- Bir sayfayı analiz et (ağdan bağımsız, test edilebilir) -----------------
export function analyzePage(html, pageUrl, {actionCode = null, today = todayISO()} = {}){
  const {document} = parseHTML(html);
  for(const el of document.querySelectorAll("script,style,noscript,template,svg")) el.remove();
  const pageTitle = clean(textOf(document.querySelector("title"))) || pageUrl;
  const host = (() => { try{ return new URL(pageUrl).host; }catch{ return ""; } })();
  const blocks = blocksOf(document);

  // Hibe/çağrı geçen bloklar → değişiklik takibi için parmak izi
  const keyBlocks = blocks.filter(b => CALL_RE.test(b.text) && !IGNORE_TEXT_RE.test(b.text));
  const blockHashes = [...new Set(keyBlocks.map(b => sha(b.text).slice(0, 10)))].sort();
  const blockTexts = Object.fromEntries(keyBlocks.map(b => [sha(b.text).slice(0, 10), b.text.slice(0, 300)]));
  const fingerprint = sha(blockHashes.join(","));

  const items = new Map();
  const put = it => {
    if(!it.url || IGNORE_URL_RE.test(it.url) || IGNORE_TEXT_RE.test(it.title + " " + it.snippet)) return;
    it.id = sha(it.url.replace(/\/$/, "") + "|" + it.type + (it.url === pageUrl ? "|" + it.title : "")).slice(0, 16);
    const old = items.get(it.id);
    if(!old){ items.set(it.id, it); return; }
    for(const k of ["deadline", "amount", "actionCode"]) if(!old[k] && it[k]) old[k] = it[k];
    if(old.title.length < 12 && it.title.length > old.title.length) old.title = it.title;
    if((it.snippet || "").length > (old.snippet || "").length) old.snippet = it.snippet;
  };
  const codeIn = s => (String(s).match(/\bCA\s?(\d{5})\b/i) || [])[1];

  // 1) Çağrı gibi duran bloklar
  for(const b of keyBlocks){
    if(!CALLISH_RE.test(b.text) && !findDates(b.text).length) continue; // sadece tanım/açıklama ise atla
    if(/^H[1-6]$/i.test(b.tag) && b.text.length < 12) continue;
    const links = [...b.el.querySelectorAll("a[href]")].map(a => ({text: clean(textOf(a)), href: absUrl(a.getAttribute("href"), pageUrl)})).filter(l => l.href && !/^mailto:|^tel:|^javascript:/i.test(l.href));
    const best = links.find(l => CALL_RE.test(l.text + " " + hrefWords(l.href))) || links.find(l => /\.(pdf|docx?)(\?|$)/i.test(l.href)) || null;
    const heading = /^H[1-6]$/i.test(b.tag) ? "" : headingBefore(b.el);
    let title = best && best.text && !WEAK_LINK_TEXT.test(best.text) && best.text.length >= 8 ? best.text : (heading && CALL_RE.test(heading) ? heading : b.text.slice(0, 140));
    const ctx = (heading ? heading + " — " : "") + b.text;
    const box = clean(textOf(b.el.closest("article,section,li,.card"))).slice(0, 800);
    put({
      title: clean(title).slice(0, 180),
      url: best ? best.href : pageUrl,
      type: classify(title + " " + ctx),
      deadline: findDeadline(ctx),
      amount: findAmount(ctx),
      snippet: b.text.slice(0, 280),
      source: pageUrl,
      actionCode: actionCode || (codeIn(ctx + " " + box + " " + (best?.href || "")) ? "CA" + codeIn(ctx + " " + box + " " + (best?.href || "")) : null)
    });
  }

  // 2) Metni/adresi doğrudan çağrı olan bağlantılar (ör. "Call-STSM-Grants-CA24140.docx")
  for(const a of document.querySelectorAll("a[href]")){
    const href = absUrl(a.getAttribute("href"), pageUrl);
    if(!href || /^mailto:|^tel:|^javascript:/i.test(href)) continue;
    const text = clean(textOf(a));
    const hw = hrefWords(href);
    const both = text + " " + hw;
    if(!CALL_RE.test(both)) continue;
    const callish = /\bcall\b|deadline|apply|open\b/i.test(both) || /\.(pdf|docx?)(\?|$)/i.test(href);
    if(!callish) continue;
    const parentText = clean(textOf(a.closest("li,p,td,article,div")) || text).slice(0, 600);
    const title = text && !WEAK_LINK_TEXT.test(text) && text.length >= 8 ? text : (headingBefore(a) || hw.split(" ").slice(-8).join(" "));
    put({
      title: clean(title).slice(0, 180),
      url: href,
      type: classify(both + " " + parentText),
      deadline: findDeadline(parentText),
      amount: findAmount(parentText),
      snippet: parentText.slice(0, 280),
      source: pageUrl,
      actionCode: actionCode || (codeIn(both + " " + parentText) ? "CA" + codeIn(both + " " + parentText) : null)
    });
  }

  // 3) Aynı sitedeki hibe/haber/etkinlik sayfalarına bağlantılar (bir adım takip için)
  const follow = [];
  for(const a of document.querySelectorAll("a[href]")){
    const href = absUrl(a.getAttribute("href"), pageUrl);
    if(!href) continue;
    let u; try{ u = new URL(href); }catch{ continue; }
    if(u.host !== host || /\.(pdf|docx?|png|jpe?g|zip)(\?|$)/i.test(u.pathname)) continue;
    const s = clean(textOf(a)) + " " + hrefWords(u.pathname);
    if(/\b(grants?|stsm|funding|calls?|opportunit|mobility|training|news|announcements?)\b/i.test(s)) follow.push(u.href.replace(/#.*$/, ""));
  }

  const list = [...items.values()].map(it => ({...it, expired: it.deadline ? daysLeft(it.deadline, today) < 0 : false}));
  return {pageTitle, fingerprint, blockHashes, blockTexts, items: list, follow: [...new Set(follow)].filter(u => u !== pageUrl)};
}

// --- Ağ ----------------------------------------------------------------------
export async function fetchPage(url, {timeoutMs = 25000, retries = 1} = {}){
  let lastErr;
  for(let attempt = 0; attempt <= retries; attempt++){
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try{
      const r = await fetch(url, {headers: {"User-Agent": UA, "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en"}, redirect: "follow", signal: ctl.signal});
      clearTimeout(t);
      if(!r.ok) throw new Error("HTTP " + r.status);
      const type = r.headers.get("content-type") || "";
      if(!/html|xml|text/i.test(type)) throw new Error("HTML değil: " + type);
      return {html: await r.text(), finalUrl: r.url || url};
    }catch(e){
      clearTimeout(t);
      lastErr = e.name === "AbortError" ? new Error("zaman aşımı") : e;
      if(attempt < retries) await new Promise(res => setTimeout(res, 2000));
    }
  }
  throw lastErr;
}

// --- Tam tarama -----------------------------------------------------------------
// data: docs/data.json içeriği (yerinde güncellenir). Dönüş: yeni öğeler + istatistik.
export async function scan(cfg, data, {fetcher = fetchPage, today = todayISO(), now = new Date().toISOString()} = {}){
  data.items = data.items || {};
  data.pages = data.pages || {};
  const t0 = Date.now();
  const stats = {pages: 0, ok: 0, fail: 0, failed: [], newItems: 0, changes: 0};
  const fresh = [];
  const seenThisRun = new Set();

  const record = (it, action, isGlobal) => {
    seenThisRun.add(it.id);
    const code = action?.code || it.actionCode || null;
    const known = data.items[it.id];
    if(known){
      Object.assign(known, {lastSeen: now, deadline: it.deadline || known.deadline, amount: it.amount || known.amount, expired: it.expired, title: it.title.length > (known.title || "").length ? it.title : known.title});
      return;
    }
    const tracked = cfg.actions.find(a => a.code === code);
    const rec = {id: it.id, kind: "call", type: it.type, title: it.title, url: it.url, source: it.source, actionCode: code,
      acronym: tracked?.acronym || null, tracked: !!tracked, global: !!isGlobal && !tracked,
      deadline: it.deadline, amount: it.amount, snippet: it.snippet, expired: it.expired, firstSeen: now, lastSeen: now};
    data.items[it.id] = rec;
    stats.newItems++;
    if(!it.expired) fresh.push(rec);
  };

  const visitPage = async (url, action, isGlobal) => {
    stats.pages++;
    const prev = data.pages[url];
    try{
      const {html} = await fetcher(url);
      const res = analyzePage(html, url, {actionCode: action?.code || null, today});
      stats.ok++;
      for(const it of res.items) record(it, action, isGlobal);
      // Sayfadaki hibe/çağrı bölümleri değişti mi?
      if(prev && prev.fingerprint && prev.fingerprint !== res.fingerprint && !isGlobal){
        const oldSet = new Set(prev.blockHashes || []);
        const added = res.blockHashes.filter(h => !oldSet.has(h));
        if(added.length){
          const snippet = res.blockTexts[added[0]] || "";
          const id = "chg-" + sha(url + "|" + res.fingerprint).slice(0, 14);
          if(!data.items[id]){
            const rec = {id, kind: "change", type: "Sayfa güncellendi", title: `${action?.acronym || ""}: "${res.pageTitle.slice(0, 80)}" sayfasında hibe/çağrı bölümü değişti`,
              url, source: url, actionCode: action?.code || null, acronym: action?.acronym || null, tracked: !!action, global: false,
              deadline: null, amount: null, snippet, expired: false, firstSeen: now, lastSeen: now};
            data.items[id] = rec; seenThisRun.add(id); stats.changes++;
            if(cfg.telegram?.notifyPageChanges !== false) fresh.push(rec);
          }
        }
      }
      data.pages[url] = {ok: true, lastOk: now, lastTry: now, title: res.pageTitle, fingerprint: res.fingerprint, blockHashes: res.blockHashes, action: action?.code || null, error: null};
      return res.follow;
    }catch(e){
      stats.fail++; stats.failed.push(`${action?.acronym || "COST"}: ${url.replace(/^https?:\/\//, "").slice(0, 60)} (${e.message})`);
      data.pages[url] = {...(prev || {}), ok: false, lastTry: now, error: String(e.message).slice(0, 120), action: action?.code || null};
      return [];
    }
  };

  for(const action of cfg.actions){
    if(action.status === "left") continue;
    const queue = [...new Set(action.pages || [])];
    const visited = new Set();
    let followed = 0;
    while(queue.length){
      const url = queue.shift();
      if(visited.has(url)) continue;
      visited.add(url);
      const follow = await visitPage(url, action, false);
      if(cfg.followLinks?.enabled && !/(^|\.)cost\.eu$/i.test(new URL(url).host)){
        for(const f of follow){
          if(followed >= (cfg.followLinks.maxPerAction ?? 6)) break;
          if(!visited.has(f) && !queue.includes(f)){ queue.push(f); followed++; }
        }
      }
    }
  }

  if(cfg.globalSearch?.enabled){
    for(const url of cfg.globalSearch.urls || []) await visitPage(url, null, true);
  }

  stats.seconds = Math.round((Date.now() - t0) / 1000);
  return {fresh, stats};
}

// Süresi çok geçmiş, uzun süredir görülmeyen ya da eski "sayfa değişti" kayıtlarını temizle
export function prune(data, cleanup = {}, today = todayISO()){
  const afterDl = cleanup.keepDaysAfterDeadline ?? 45, unseen = cleanup.keepDaysUnseen ?? 180, chg = cleanup.keepDaysPageChange ?? 30;
  let n = 0;
  for(const [id, it] of Object.entries(data.items || {})){
    const sinceSeen = -daysLeft(String(it.lastSeen || it.firstSeen).slice(0, 10), today);
    const sinceFirst = -daysLeft(String(it.firstSeen).slice(0, 10), today);
    const dl = it.deadline ? -daysLeft(it.deadline, today) : null;
    if((dl !== null && dl > afterDl) || sinceSeen > unseen || (it.kind === "change" && sinceFirst > chg)){ delete data.items[id]; n++; }
    else if(it.deadline) it.expired = daysLeft(it.deadline, today) < 0;
  }
  return n;
}
