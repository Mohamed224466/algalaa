/**
 * محرك بحث عربي ذكي بالكلمة الأقرب (Fuzzy + Phonetic Arabic Search)
 * يتجاوز الأخطاء الإملائية (كجو -> كاجو، فزدق -> فستق، محمس -> محمص، ة/ه، أ/إ/آ/ا، ى/ي، ال التعريف)
 * ويعمل بنفس الكفاءة في صفحة المنتجات للعملاء وفي لوحة تحكم الإدارة.
 */
(function (global) {
  function normalizeArabic(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // remove diacritics & tatweel
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىئ]/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/[^\u0621-\u064A0-9a-z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function phoneticArabic(text) {
    return normalizeArabic(text)
      .replace(/[صث]/g, 'س')
      .replace(/ض/g, 'د')
      .replace(/[ذظ]/g, 'ز')
      .replace(/ط/g, 'ت')
      .replace(/[قء]/g, 'ك')
      .replace(/غ/g, 'ع')
      .replace(/(.)\1+/g, '$1'); // collapse repeated chars like كااجوو -> كاجو
  }

  function stripAl(word) {
    return word.length > 3 && word.startsWith('ال') ? word.slice(2) : word;
  }

  function tokenize(text) {
    const norm = normalizeArabic(text);
    if (!norm) return [];
    return norm.split(' ').filter(Boolean);
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    if (Math.abs(m - n) > 3) return Math.abs(m - n);
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= n; j++) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      const tmp = prev;
      prev = curr;
      curr = tmp;
    }
    return prev[n];
  }

  function tokenScore(queryToken, targetTokens) {
    const qt = stripAl(queryToken);
    const qtPhon = stripAl(phoneticArabic(queryToken));
    if (!qt) return 0;

    let best = 0;
    for (let i = 0; i < targetTokens.length; i++) {
      const ttRaw = targetTokens[i];
      const tt = stripAl(ttRaw);
      const ttPhon = stripAl(phoneticArabic(ttRaw));

      if (tt === qt || ttRaw === queryToken) {
        best = Math.max(best, 100);
        continue;
      }
      if (tt.startsWith(qt) || ttRaw.startsWith(queryToken)) {
        best = Math.max(best, 88);
        continue;
      }
      if (qt.length >= 2 && tt.includes(qt)) {
        best = Math.max(best, 76);
        continue;
      }
      if (qtPhon && ttPhon === qtPhon) {
        best = Math.max(best, 84);
        continue;
      }
      if (qtPhon.length >= 2 && ttPhon.startsWith(qtPhon)) {
        best = Math.max(best, 74);
        continue;
      }
      if (qtPhon.length >= 3 && ttPhon.includes(qtPhon)) {
        best = Math.max(best, 64);
        continue;
      }

      // Fuzzy Levenshtein on normalized & phonetic forms
      const maxAllowed = qt.length <= 3 ? 1 : qt.length <= 6 ? 2 : 3;
      const d1 = levenshtein(qt, tt);
      if (d1 <= maxAllowed) {
        const ratio = 1 - d1 / Math.max(qt.length, tt.length);
        if (ratio >= 0.5) best = Math.max(best, Math.round(52 + ratio * 28));
      }
      if (qtPhon && ttPhon) {
        const d2 = levenshtein(qtPhon, ttPhon);
        if (d2 <= maxAllowed) {
          const ratio2 = 1 - d2 / Math.max(qtPhon.length, ttPhon.length);
          if (ratio2 >= 0.5) best = Math.max(best, Math.round(48 + ratio2 * 28));
        }
      }
      // Prefix fuzzy (user still typing a word with a typo)
      if (qt.length >= 3 && tt.length > qt.length) {
        const pref = tt.slice(0, qt.length);
        const dp = levenshtein(qt, pref);
        if (dp <= 1) best = Math.max(best, 62);
      }
    }
    return best;
  }

  function scoreMatch(query, fields) {
    const qNorm = normalizeArabic(query);
    if (!qNorm) return 1;
    const qTokens = tokenize(qNorm);
    if (qTokens.length === 0) return 1;

    const primaryText = Array.isArray(fields) ? String(fields[0] || '') : String(fields || '');
    const allText = Array.isArray(fields) ? fields.join(' ') : primaryText;

    const pNorm = normalizeArabic(primaryText);
    const allNorm = normalizeArabic(allText);
    const pTokens = tokenize(primaryText);
    const allTokens = tokenize(allText);

    let bonus = 0;
    if (pNorm === qNorm) bonus += 160;
    else if (pNorm.startsWith(qNorm)) bonus += 110;
    else if (pNorm.includes(qNorm)) bonus += 75;
    else if (allNorm.includes(qNorm)) bonus += 45;

    let totalTokenScore = 0;
    let matchedCount = 0;
    for (let i = 0; i < qTokens.length; i++) {
      const pScore = tokenScore(qTokens[i], pTokens);
      const aScore = pScore >= 85 ? pScore : Math.max(pScore, Math.round(tokenScore(qTokens[i], allTokens) * 0.85));
      if (aScore > 0) matchedCount++;
      totalTokenScore += aScore;
    }

    // Require majority of query words to match (all words when 1-2 words)
    const minNeeded = qTokens.length <= 2 ? qTokens.length : Math.ceil(qTokens.length * 0.65);
    if (matchedCount < minNeeded && bonus === 0) return 0;

    return bonus + Math.round(totalTokenScore / qTokens.length);
  }

  function searchItems(items, query, getFields) {
    const q = String(query || '').trim();
    if (!q) return items.slice();
    const scored = [];
    for (let i = 0; i < items.length; i++) {
      const s = scoreMatch(q, getFields(items[i]));
      if (s > 0) scored.push({ item: items[i], score: s, idx: i });
    }
    scored.sort(function (a, b) {
      return b.score - a.score || a.idx - b.idx;
    });
    return scored.map(function (entry) {
      return entry.item;
    });
  }

  global.AlgalaaSearch = {
    normalizeArabic: normalizeArabic,
    phoneticArabic: phoneticArabic,
    scoreMatch: scoreMatch,
    searchItems: searchItems,
  };
})(window);
