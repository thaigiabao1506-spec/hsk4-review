/* =============================================================
 * core/02-srs.js — lặp lại ngắt quãng (SM-2 rút gọn) + sổ lỗi (đúng 3 lần liên tiếp thì gỡ)
 * ============================================================= */
const srsOf = id => S.srs[id];
const isDue = id => { const s = srsOf(id); return s && s.due <= Date.now(); };
const isMastered = id => { const s = srsOf(id); return s && s.iv >= 21; };
function grade(id, g) { // g: 1 Quên, 2 Khó, 3 Nhớ, 4 Dễ
  const s = S.srs[id] || { iv: 0, ef: 2.5, reps: 0, lapses: 0, due: 0 };
  if (g === 1) { s.iv = 0; s.lapses++; s.ef = Math.max(1.3, s.ef - .2); s.due = Date.now() + 60 * 1000; addWordMistake(id); }
  else {
    if (g === 2) { s.iv = Math.max(1, Math.round((s.iv || 1) * 1.2)); s.ef = Math.max(1.3, s.ef - .15); }
    if (g === 3) { s.iv = s.iv === 0 ? 1 : s.iv === 1 ? 3 : Math.round(s.iv * s.ef); }
    if (g === 4) { s.iv = s.iv === 0 ? 4 : Math.round(s.iv * s.ef * 1.3); s.ef += .15; }
    s.due = today() + s.iv * DAY; s.reps++;
    wordCorrect(id);
  }
  s.last = Date.now(); S.srs[id] = s; logToday('cards'); save();
}

/* --- sổ lỗi --- */
function addWordMistake(id) { const m = S.mistakes.words[id] || { n: 0, streak: 0 }; m.n++; m.streak = 0; m.t = Date.now(); S.mistakes.words[id] = m; save(); }
function wordCorrect(id) { const m = S.mistakes.words[id]; if (!m) return; m.streak++; if (m.streak >= 3) { delete S.mistakes.words[id]; toast('Đã gỡ 1 từ khỏi sổ lỗi 🎉'); } save(); }
function addSentMistake(key, info) { const m = S.mistakes.sentences[key] || Object.assign({ n: 0, streak: 0 }, info); m.n++; m.streak = 0; m.t = Date.now(); m.user = info.user || m.user; S.mistakes.sentences[key] = m; save(); }
function sentCorrect(key) { const m = S.mistakes.sentences[key]; if (!m) return; m.streak++; if (m.streak >= 3) delete S.mistakes.sentences[key]; save(); }
