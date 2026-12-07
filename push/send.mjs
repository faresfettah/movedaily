// Envoie les notifications MoveDaily (lancé par GitHub Actions toutes les heures)
import webpush from 'web-push';
import { readFileSync } from 'node:fs';

const MSG = JSON.parse(readFileSync(new URL('../messages.json', import.meta.url), 'utf8'));
const { VAPID_PUBLIC, VAPID_PRIVATE, SUBSCRIPTIONS = '', FORCE = 'false' } = process.env;
if (!VAPID_PUBLIC || !VAPID_PRIVATE) { console.error('Clés VAPID manquantes'); process.exit(1); }
webpush.setVapidDetails('https://github.com/faresfettah/movedaily', VAPID_PUBLIC, VAPID_PRIVATE);

// Heure de Paris. Le cron tourne à hh:17 ; on retire 17 min pour retrouver l'heure prévue même si GitHub a du retard.
const ref = new Date(Date.now() - 17 * 60000);
const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hour12: false })
  .formatToParts(ref).map(p => [p.type, p.value]));
const hour = +parts.hour % 24;
const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday);
const dayNum = Math.floor(Date.UTC(+parts.year, +parts.month - 1, +parts.day) / 864e5);
const force = FORCE === 'true';
console.log(`Paris : jour ${weekday} (0 = lundi), ${hour} h. Envoi forcé : ${force}`);

const payload = JSON.stringify({
  title: MSG.hooks[dayNum % MSG.hooks.length],
  body: MSG.quotes[dayNum % MSG.quotes.length] + '\nDéfi : ' + MSG.challenges[dayNum % MSG.challenges.length]
});

const codes = SUBSCRIPTIONS.split(/\s+/).filter(c => c.startsWith('MD1.'));
let sent = 0, failed = 0;
for (const [i, code] of codes.entries()) {
  let c;
  try { c = JSON.parse(Buffer.from(code.slice(4), 'base64').toString('utf8')); } catch { console.error(`Code ${i + 1} illisible`); failed++; continue; }
  if (!force && !(c.d.includes(weekday) && c.h === hour)) { console.log(`Code ${i + 1} : pas prévu maintenant (jours ${c.d}, ${c.h} h)`); continue; }
  try { await webpush.sendNotification(c.s, payload, { TTL: 3600, urgency: 'high' }); sent++; console.log(`Code ${i + 1} : notification envoyée`); }
  catch (e) { failed++; console.error(`Code ${i + 1} : échec ${e.statusCode || ''} ${e.statusCode === 404 || e.statusCode === 410 ? "(abonnement expiré : réactive les notifications dans l'appli)" : e.body || e.message}`); }
}
console.log(`${codes.length} abonnement(s), ${sent} envoyée(s), ${failed} échec(s)`);
if (failed) process.exit(1);
