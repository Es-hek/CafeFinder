// Allowed values for the study-related attributes. Used by validation, the search filters and the forms.
const SOCKETS = { none: 'No sockets', few: 'Some sockets', many: 'Plenty of sockets' };
const NOISE = { quiet: 'Quiet', moderate: 'Moderate', lively: 'Lively' };
const PRICE = { 1: '$ (under HK$40 a drink)', 2: '$$ (HK$40-60)', 3: '$$$ (over HK$60)' };

// "HH:MM" <-> minutes since midnight
const TIME_RX = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// Current time in Hong Kong as minutes since midnight (used by the "Open now" filter)
const hkNowMin = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date());
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return get('hour') * 60 + get('minute');
};

// Is a café open at minute m? closeMin can be > 1440 for cafés that close after midnight.
const isOpenAt = (cafe, m) =>
  cafe.openMin <= m && m < cafe.closeMin || m + 1440 < cafe.closeMin;

module.exports = { SOCKETS, NOISE, PRICE, TIME_RX, toMin, hkNowMin, isOpenAt };
