const config = require('../config');
function zonedParts(date = new Date(), timeZone = config.timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
}
function eventStatus(date = new Date()) {
  const p = zonedParts(date);
  const year = config.eventYear;
  const inYear = p.year === year;
  const inPeriod = inYear && p.month === config.startMonth && p.day >= config.startDay && p.day <= config.endDay;
  return { ...p, year, inPeriod, availableDay: inPeriod ? p.day : null,
    before: p.year < year || (p.year === year && (p.month < config.startMonth || (p.month === config.startMonth && p.day < config.startDay))),
    after: p.year > year || (p.year === year && (p.month > config.startMonth || (p.month === config.startMonth && p.day > config.endDay))) };
}
function nextMidnight(date = new Date()) {
  const p = zonedParts(date);
  // L'événement utilise Europe/Paris par défaut. Calcul via Intl pour garder le code portable.
  const nowLocalAsUtc = Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
  const targetLocalAsUtc = nowLocalAsUtc - (p.hour*3600+p.minute*60+p.second)*1000 + 86400000;
  const offset = nowLocalAsUtc - date.getTime();
  return new Date(targetLocalAsUtc - offset);
}
// Timestamp Unix (en secondes) de minuit, heure locale de l'événement, pour une date donnée.
// Sert aux dates dynamiques de Discord : <t:...:D> (date) et <t:...:R> (« dans 5 jours »).
function localMidnightUnix(year, month, day, timeZone = config.timezone) {
  const guess = Date.UTC(year, month - 1, day, 0, 0, 0);
  const p = zonedParts(new Date(guess), timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.floor((guess - (asUtc - guess)) / 1000);
}
module.exports = { zonedParts, eventStatus, nextMidnight, localMidnightUnix };
