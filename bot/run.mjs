// GitHub Actions'ın çalıştırdığı ana betik.
//   node bot/run.mjs                 → tara, docs/data.json'u güncelle, Telegram'a özet gönder
//   node bot/run.mjs --test-telegram → sadece Telegram bağlantısını dene
//   node bot/run.mjs --dry-run       → tara ama dosyaya yazma ve mesaj atma
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { scan, prune, daysLeft, todayISO } from "./scanner.mjs";
import { sendTelegram, telegramConfigured, buildDigest } from "./telegram.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const CONFIG = ROOT + "bot/config.json";
const DATA = ROOT + "docs/data.json";
const args = new Set(process.argv.slice(2));

const repo = process.env.GITHUB_REPOSITORY || "";
const [owner, name] = repo.split("/");
const pagesUrl = process.env.PAGES_URL || (owner && name ? `https://${owner.toLowerCase()}.github.io/${name}/` : "");

if(args.has("--test-telegram")){
  await sendTelegram(`✅ <b>COST STSM Radarı</b> bağlantısı çalışıyor.\nBot ${repo || "yerel"} deposundan mesaj atabiliyor.${pagesUrl ? `\n<a href="${pagesUrl}">Panoyu aç</a>` : ""}`);
  console.log("Telegram test mesajı gönderildi.");
  process.exit(0);
}

const cfg = JSON.parse(readFileSync(CONFIG, "utf8"));
const data = existsSync(DATA) ? JSON.parse(readFileSync(DATA, "utf8")) : {};
const firstRun = !data.lastRun;

console.log(`Tarama başlıyor (${todayISO()}), takip edilen Action: ${cfg.actions.length}, kayıtlı öğe: ${Object.keys(data.items || {}).length}`);
const {fresh, stats} = await scan(cfg, data);
const removed = prune(data, cfg.cleanup);

const line = `${stats.pages} sayfa (${stats.ok} açıldı, ${stats.fail} açılmadı), ${stats.newItems} yeni çağrı, ${stats.changes} sayfa güncellemesi, ${removed} eski kayıt silindi, ${stats.seconds} sn`;
console.log(line);
for(const f of stats.failed) console.log("  ! " + f);
for(const it of fresh) console.log(`  + [${it.type}] ${it.acronym || it.actionCode || "COST"} | ${it.title} | ${it.deadline || "-"}`);

if(args.has("--dry-run")){ console.log("--dry-run: dosya yazılmadı."); process.exit(0); }

// Panonun da okuyacağı Action listesini (config'ten) veriye kopyala
data.actions = cfg.actions.map(a => ({...a}));
const now = new Date();
const stamp = now.toLocaleString("tr-TR", {timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"});
data.lastRun = now.toISOString();
data.lastStats = stats;
data.repo = repo || data.repo || "";
data.log = [`${stamp}  ${line}${stats.failed.length ? " · açılmayanlar: " + stats.failed.join("; ") : ""}`].concat(data.log || []).slice(0, 60);
writeFileSync(DATA, JSON.stringify(data, null, 1) + "\n");
console.log(`docs/data.json yazıldı: ${Object.keys(data.items).length} kayıt.`);

const tg = cfg.telegram || {};
const toSend = fresh.filter(i => !i.global || tg.includeOtherActions).filter(i => !(firstRun && i.kind === "change"));
if(!telegramConfigured()){
  console.log("Telegram ayarlı değil, mesaj atlanıyor.");
} else if(toSend.length || tg.sendWhenNothingNew){
  let text = toSend.length
    ? buildDigest(toSend, {maxItems: tg.maxItems ?? 10, pagesUrl, daysLeft})
    : `🇪🇺 COST STSM Radarı: bu taramada yeni çağrı yok.${pagesUrl ? `\n<a href="${pagesUrl}">Panoyu aç</a>` : ""}`;
  if(firstRun && toSend.length) text = "🟢 <b>İlk tarama</b>: şu an açık görünen çağrılar aşağıda. Bundan sonra sadece yenileri gelecek.\n\n" + text;
  try{ await sendTelegram(text); console.log("Telegram özeti gönderildi."); }
  catch(e){ console.log("::warning title=Telegram::" + e.message); }
} else {
  console.log("Yeni bir şey yok, Telegram mesajı atılmadı.");
}
if(stats.ok === 0 && stats.pages > 0) console.log("::warning title=Hiçbir sayfa açılmadı::Siteler GitHub sunucularını engelliyor olabilir. Tarama günlüğüne bakın.");
