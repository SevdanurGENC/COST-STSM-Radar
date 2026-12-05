// Telegram Bot API ile mesaj gönderir. Token ve sohbet kimliği GitHub "Secrets" içinden gelir, depoda saklanmaz.
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

export function telegramConfigured(){
  return !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
}

export async function sendTelegram(text){
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if(!token || !chat) throw new Error("TELEGRAM_BOT_TOKEN veya TELEGRAM_CHAT_ID tanımlı değil (GitHub > Settings > Secrets and variables > Actions).");
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true})
  });
  const body = await r.json().catch(() => ({}));
  if(!r.ok || !body.ok){
    const why = body.description || r.status;
    let hint = "";
    if(/chat not found/i.test(why)) hint = " → Sohbet kimliği yanlış ya da bota hiç /start yazmadın.";
    if(/unauthorized/i.test(why)) hint = " → Bot token'ı yanlış.";
    throw new Error("Telegram hatası: " + why + hint);
  }
  return body;
}

const fmtDate = iso => new Date(iso + "T00:00:00Z").toLocaleDateString("tr-TR", {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});
const ICON = {"STSM": "✈️", "Konferans hibesi": "🎤", "Sanal hareketlilik": "💻", "Eğitim okulu": "🎓", "Hibe çağrısı": "📣", "Sayfa güncellendi": "🔄"};

export function buildDigest(fresh, {maxItems = 10, pagesUrl = "", daysLeft}){
  const calls = fresh.filter(i => i.kind === "call"), changes = fresh.filter(i => i.kind === "change");
  const parts = [];
  if(calls.length) parts.push(`${calls.length} yeni çağrı`);
  if(changes.length) parts.push(`${changes.length} sayfa güncellemesi`);
  const lines = [`🇪🇺 <b>COST STSM Radarı</b>: ${parts.join(", ")}`, ""];
  const sorted = [...calls].sort((a, b) => String(a.deadline || "9").localeCompare(String(b.deadline || "9"))).concat(changes);
  for(const it of sorted.slice(0, maxItems)){
    const d = daysLeft(it.deadline);
    const tag = it.acronym ? `<b>${esc(it.acronym)}</b> · ` : (it.actionCode ? `${esc(it.actionCode)} · ` : "");
    lines.push(`${ICON[it.type] || "📣"} ${tag}${esc(it.type)}`);
    lines.push(`<a href="${esc(it.url)}">${esc(it.title)}</a>`);
    const meta = [];
    if(it.deadline) meta.push(`son tarih ${fmtDate(it.deadline)}${d !== null && d <= 10 ? ` ⚠️ ${d} gün` : ""}`);
    if(it.amount) meta.push(`en fazla ${it.amount.toLocaleString("tr-TR")} €`);
    if(meta.length) lines.push(meta.join(" · "));
    lines.push("");
  }
  const hidden = sorted.length - Math.min(sorted.length, maxItems);
  if(hidden > 0) lines.push(`+${hidden} kayıt daha panoda.`);
  if(pagesUrl) lines.push(`<a href="${esc(pagesUrl)}">Panoyu aç</a>`);
  let text = lines.join("\n");
  if(text.length > 4000) text = text.slice(0, 3990) + "…";
  return text;
}
