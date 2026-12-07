/* =============================================================
 * core/01-state.js — dữ liệu từ R (window.HSK_DATA) + tiến độ người học (localStorage)
 * ============================================================= */
const D = window.HSK_DATA;
const KEY = 'hsk4-review-v1';
const VOCAB_BY_ID = Object.fromEntries(D.vocab.map(w => [w.id, w]));
const LESSON = Object.fromEntries(D.lessons.map(l => [l.lesson, l]));

const DEFAULT = {
  sel: [1], srs: {}, mistakes: { words: {}, sentences: {} }, done: { reading: {}, grammar: {} },
  custom: { readings: [] }, drafts: {}, log: {},
  opt: { newPerDay: 20, dir: 'zh', beyond: true, tts: true, autoSpeak: false, lang: 'en', hanviet: true }
};
let S;
try { S = Object.assign({}, DEFAULT, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = JSON.parse(JSON.stringify(DEFAULT)); }
S.opt = Object.assign({}, DEFAULT.opt, S.opt); S.mistakes = Object.assign({ words: {}, sentences: {} }, S.mistakes);
S.done = Object.assign({ reading: {}, grammar: {} }, S.done); S.custom = Object.assign({ readings: [] }, S.custom);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const logToday = (k, n = 1) => { const t = new Date().toISOString().slice(0, 10); S.log[t] = S.log[t] || {}; S.log[t][k] = (S.log[t][k] || 0) + n; save(); };

const toast = msg => { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 1800); };
const speak = txt => {
  if (!S.opt.tts || !window.speechSynthesis) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'zh-CN'; u.rate = .85; speechSynthesis.speak(u);
};
const copy = async txt => { try { await navigator.clipboard.writeText(txt); toast('Đã sao chép'); } catch (e) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('Đã sao chép'); } };

/* --- bài đang chọn --- */
const inSel = ls => ls.some(l => S.sel.includes(l));
const selVocab = () => D.vocab.filter(w => inSel(w.lessons) && (S.opt.beyond || !w.beyond));
const selLabel = () => {
  const s = S.sel.slice().sort((a, b) => a - b); if (!s.length) return 'chưa chọn bài';
  const parts = []; let st = s[0], pv = s[0];
  for (let i = 1; i <= s.length; i++) { if (s[i] === pv + 1) { pv = s[i]; continue; } parts.push(st === pv ? `${st}` : `${st}–${pv}`); st = pv = s[i]; }
  return 'Bài ' + parts.join(', ');
};

/* --- ngôn ngữ nghĩa: 'en' (mặc định), 'vi', 'both' ---
 * Dữ liệu có cặp cột <base>_en / <base>_vi (câu luyện: en / vi).
 * tr(obj, 'meaning') → nghĩa theo ngôn ngữ đang chọn. */
const LANG_LABEL = { en: 'Anh', vi: 'Việt', both: 'Anh + Việt' };
function tr(o, base) {
  if (!o) return '';
  const k = l => base ? `${base}_${l}` : l;
  const en = o[k('en')] || '', vi = o[k('vi')] || '';
  if (S.opt.lang === 'vi') return vi || en;
  if (S.opt.lang === 'both') return en && vi ? `${en} · ${vi}` : (en || vi);
  return en || vi;
}
const langName = () => S.opt.lang === 'vi' ? 'tiếng Việt' : 'tiếng Anh';
const hv = w => S.opt.hanviet && w.hanviet ? w.hanviet : '';
