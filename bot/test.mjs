// Ağa çıkmadan, örnek HTML sayfalarıyla tarayıcıyı test eder:  npm test
import assert from "node:assert/strict";
import { analyzePage, findDeadline, findDates, findAmount, scan, prune } from "./scanner.mjs";
import { buildDigest } from "./telegram.mjs";

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log("✓ " + name); };
const at = async (name, fn) => { await fn(); passed++; console.log("✓ " + name); };
const TODAY = "2026-12-05";

// --- Örnek sayfalar ---
const GRANTS_SOON = `<html><head><title>Grants | MLQC4FC</title></head><body>
<nav><a href="index.html">Home</a><a href="news.html">News</a><a href="resources-grants.html">Grants</a><a href="events-training.html">Training schools</a></nav>
<h1>Grants &amp; funding support</h1><h2>Grant programmes</h2>
<ul><li><b>STSM</b> – short-term scientific missions for exchange visits.</li>
<li>Young Researcher and Innovator Conference grants for early-career participation.</li>
<li>Inclusiveness Target Country Conference grants for researchers from ITC-based institutions.</li></ul>
<h2>How to apply</h2><p>Grant calls, application forms and evaluation criteria will appear soon.</p>
<a href="docs/Grant%20Evaluation%20Committee%20guidelines%20GP1.pdf">Application Guidelines</a>
<a href="https://www.cost.eu/opencall">Open call</a></body></html>`;

const GRANTS_OPEN = GRANTS_SOON.replace("Grant calls, application forms and evaluation criteria will appear soon.",
  "The 1st call for STSMs is now open. Deadline: 15 February 2027. Grants of up to €4,000. <a href='docs/STSM_call_GP2.pdf'>STSM call GP2 (PDF)</a>");

const EEG = `<html><head><title>Grants – EEG101</title></head><body><h1>Grants</h1>
<h2>Funding opportunities with EEG101</h2>
<p>We are pleased to announce the first call for Short-Term Scientific Missions (STSMs) up to €4000, conference grants up to €2500 and virtual mobility grants up to €1500. Applications must be submitted via e-COST by 3 April 2026.</p>
<h3>Training school on EEG harmonisation</h3>
<p>Call for trainees: apply before 12 March 2027 using the form <a href="https://forms.example.org/ts">here</a>.</p></body></html>`;

const COSTPAGE = `<html><head><title>CA24140 - ONWARD</title></head><body><h1>CA24140</h1>
<h2>Description</h2><p>The Action addresses ...</p>
<h2>Documents</h2><ul><li><a href="https://www.cost.eu/uploads/2025/12/Call-STSM-Grants-CA24140-ONWARD.docx">Call for STSM Grants</a> – open until 30 June 2026, or until funds are exhausted.</li></ul>
<p>Submit a proposal to the <a href="https://www.cost.eu/opencall">Open Call for new COST Actions</a> before the collection date 28 October 2026.</p></body></html>`;

const SEARCH = `<html><head><title>Search STSM</title></head><body>
<article><h2><a href="https://www.cost.eu/events/onward-call-for-stsms/">ONWARD - Call for STSMs and Conference Grants</a></h2><p>CA24140 call, deadline 30 June 2026.</p></article>
<article><h2><a href="https://www.cost.eu/events/xyz-call/">CA24146 MLQC4FC call for STSMs</a></h2><p>Apply by 1 March 2027.</p></article></body></html>`;

// --- Tarih / tutar ---
t("tarih biçimleri", () => {
  assert.deepEqual(findDates("on 3 April 2026 and April 5, 2026 or 2026-04-07 or 08.04.2026").map(d => d.iso), ["2026-04-03", "2026-04-05", "2026-04-07", "2026-04-08"]);
  assert.equal(findDeadline("Deadline: 15th of February 2027"), "2027-02-15");
  assert.equal(findDeadline("STSM may start from June 1. Apply before 5pm GMT, May 6, 2026"), "2026-05-06");
  assert.equal(findDeadline("The meeting was held on 3 May 2026."), null);
  assert.equal(findAmount("up to €4,000 per grant"), 4000);
  assert.equal(findAmount("maximum 2500 EUR"), 2500);
  assert.equal(findAmount("in 2026 we"), null);
});

// --- Sayfa analizi ---
t("açıklama sayfası: tanım metinleri çağrı sayılmaz, Open Call yok sayılır", () => {
  const r = analyzePage(GRANTS_SOON, "https://cost-mlqc4fc.github.io/resources-grants.html", {actionCode: "CA24146", today: TODAY});
  assert.equal(r.items.length, 0, JSON.stringify(r.items, null, 1));
  assert.ok(r.blockHashes.length >= 2);
  assert.ok(r.follow.includes("https://cost-mlqc4fc.github.io/news.html"));
  assert.ok(r.follow.includes("https://cost-mlqc4fc.github.io/events-training.html"));
});

t("çağrı açılınca: STSM, son tarih ve tutar bulunur", () => {
  const r = analyzePage(GRANTS_OPEN, "https://cost-mlqc4fc.github.io/resources-grants.html", {actionCode: "CA24146", today: TODAY});
  const stsm = r.items.find(i => i.type === "STSM");
  assert.ok(stsm, JSON.stringify(r.items, null, 1));
  assert.equal(stsm.deadline, "2027-02-15");
  assert.equal(stsm.amount, 4000);
  assert.match(stsm.url, /STSM_call_GP2\.pdf$/);
  assert.equal(stsm.expired, false);
});

t("EEG101: süresi geçmiş STSM + açık eğitim okulu", () => {
  const r = analyzePage(EEG, "https://eeg101.eu/grants", {actionCode: "CA24148", today: TODAY});
  const stsm = r.items.find(i => i.type === "STSM");
  const ts = r.items.find(i => i.type === "Eğitim okulu");
  assert.ok(stsm && ts, JSON.stringify(r.items, null, 1));
  assert.equal(stsm.deadline, "2026-04-03"); assert.equal(stsm.expired, true);
  assert.equal(ts.deadline, "2027-03-12"); assert.equal(ts.expired, false);
  assert.match(ts.title, /Training school/i);
});

t("cost.eu sayfası: çağrı belgesi bağlantısı bulunur, yeni Action Open Call'ı atlanır", () => {
  const r = analyzePage(COSTPAGE, "https://www.cost.eu/actions/CA24140/", {actionCode: "CA24140", today: TODAY});
  assert.equal(r.items.length, 1, JSON.stringify(r.items, null, 1));
  assert.equal(r.items[0].title, "Call for STSM Grants");
  assert.equal(r.items[0].deadline, "2026-06-30");
});

t("genel arama: Action kodu metinden okunur", () => {
  const r = analyzePage(SEARCH, "https://www.cost.eu/?s=STSM", {today: TODAY});
  const codes = r.items.map(i => i.actionCode).sort();
  assert.deepEqual([...new Set(codes)], ["CA24140", "CA24146"]);
});

// --- Uçtan uca tarama (sahte ağ) ---
await at("tarama: ilk çalıştırma, sayfa değişikliği, genel arama, açılmayan sayfa", async () => {
  const cfg = {
    actions: [{code: "CA24146", acronym: "MLQC4FC", pages: ["https://cost-mlqc4fc.github.io/resources-grants.html"]},
              {code: "CA24148", acronym: "EEG101", pages: ["https://eeg101.eu/grants", "https://eeg101.eu/broken"]}],
    globalSearch: {enabled: true, urls: ["https://www.cost.eu/?s=STSM"]},
    followLinks: {enabled: true, maxPerAction: 2},
    telegram: {notifyPageChanges: true}
  };
  let grantsHtml = GRANTS_SOON;
  const pages = () => ({
    "https://cost-mlqc4fc.github.io/resources-grants.html": grantsHtml,
    "https://cost-mlqc4fc.github.io/news.html": "<html><title>News</title><body><p>Kick-off meeting held.</p></body></html>",
    "https://cost-mlqc4fc.github.io/events-training.html": "<html><title>Training</title><body><p>No training schools yet.</p></body></html>",
    "https://eeg101.eu/grants": EEG,
    "https://www.cost.eu/?s=STSM": SEARCH
  });
  const fetcher = async url => { const h = pages()[url]; if(!h) throw new Error("HTTP 404"); return {html: h}; };
  const data = {};
  const r1 = await scan(cfg, data, {fetcher, today: TODAY, now: "2026-12-05T06:00:00Z"});
  assert.equal(r1.stats.fail, 1);
  assert.equal(r1.stats.ok, 5);  // 1 hibe + 2 takip edilen + 1 EEG + 1 arama
  assert.ok(r1.fresh.some(i => i.type === "Eğitim okulu" && i.acronym === "EEG101"));
  assert.ok(!r1.fresh.some(i => i.expired), "süresi geçmiş çağrı bildirilmemeli");
  const tracked146 = Object.values(data.items).find(i => i.actionCode === "CA24146");
  assert.ok(tracked146 && tracked146.tracked && !tracked146.global, "listedeki Action'ın genel aramadaki çağrısı 'takip edilen' sayılmalı");
  assert.ok(Object.values(data.items).some(i => i.actionCode === "CA24140" && i.global));

  // Aynı içerik → yeni bir şey yok
  const r2 = await scan(cfg, data, {fetcher, today: TODAY, now: "2026-12-05T15:00:00Z"});
  assert.equal(r2.fresh.length, 0, JSON.stringify(r2.fresh, null, 1));

  // Hibe sayfasında çağrı açıldı → yeni STSM + sayfa güncellemesi
  grantsHtml = GRANTS_OPEN;
  const r3 = await scan(cfg, data, {fetcher, today: TODAY, now: "2026-12-06T06:00:00Z"});
  assert.ok(r3.fresh.some(i => i.kind === "call" && i.type === "STSM" && i.acronym === "MLQC4FC" && i.deadline === "2027-02-15"));
  assert.ok(r3.fresh.some(i => i.kind === "change" && i.acronym === "MLQC4FC"));
  const msg = buildDigest(r3.fresh, {pagesUrl: "https://x.github.io/y/", daysLeft: () => 70});
  assert.match(msg, /COST STSM Radarı/); assert.match(msg, /MLQC4FC/); assert.ok(msg.length < 4000);

  // Temizlik: süresi 45 günden fazla geçmiş kayıt silinir
  const before = Object.keys(data.items).length;
  const n = prune(data, {keepDaysAfterDeadline: 45, keepDaysUnseen: 180, keepDaysPageChange: 30}, TODAY);
  assert.ok(n >= 1 && Object.keys(data.items).length === before - n);
});

console.log(`\n${passed} test geçti.`);
