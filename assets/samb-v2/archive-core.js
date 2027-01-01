/* Deterministic, browser-local public-record retrieval; no LLM or network inference. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SamBArchive = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const destinations = Object.freeze({
    '#featured-record': 'Advent Telluria',
    '#chronicle': 'Chronicle',
    '#world': 'Telluria',
    '#characters': 'Character Records',
    '#about': 'About Lost Sols',
    '#updates': 'Follow the Signal'
  });
  const normalize = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase('en-US')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
  function cleanText(value, max, name) {
    if (typeof value !== 'string' || !value.trim() || value.length > max || /[\u0000-\u0008\u000E-\u001F\u007F]/.test(value)) throw new Error('Invalid '+name);
    return value.trim();
  }
  function validate(payload) {
    if (!payload || payload.version !== 1 || !Array.isArray(payload.records) || payload.records.length > 500) throw new Error('Invalid public archive format');
    const ids = new Set();
    const records = payload.records.map(record => {
      if (!record || typeof record !== 'object') throw new Error('Invalid record');
      const id = cleanText(record.id,96,'record identifier');
      if (!/^[a-z0-9_-]+$/.test(id) || ids.has(id)) throw new Error('Invalid or duplicate record identifier');
      ids.add(id);
      if (!Array.isArray(record.triggers) || record.triggers.length < 1 || record.triggers.length > 50) throw new Error('Invalid trigger list');
      const triggers = [...new Set(record.triggers.map(t => cleanText(t,120,'trigger'))) ];
      if (triggers.some(t => !normalize(t))) throw new Error('A trigger must contain a letter or number');
      if (!Object.hasOwn(destinations, record.link)) throw new Error('Record link is not an approved public destination');
      return {id, title:cleanText(record.title,120,'title'), triggers,
        answer:cleanText(record.answer,1800,'approved answer'), link:record.link,
        linkLabel:cleanText(record.linkLabel,100,'link label')};
    });
    return {version:1, records};
  }
  function lookup(input, archive) {
    const q = normalize(String(input ?? '').slice(0,500));
    if (!q) return {kind:'empty'};
    const framed = ' '+q+' ';
    const scores = [];
    for (const record of archive.records) {
      let score = 0;
      for (const trigger of record.triggers) {
        const key = normalize(trigger);
        if (framed.includes(' '+key+' ')) score = Math.max(score,key.split(' ').length);
      }
      if (score) scores.push({record,score});
    }
    if (!scores.length) return {kind:'unknown'};
    // A long named phrase (e.g. Advent Telluria) outranks its generic subphrase;
    // equally specific topics are never silently merged into invented lore.
    scores.sort((a,b) => b.score-a.score);
    const best = scores[0], tied = scores.filter(item => item.score===best.score);
    if (tied.length > 1) return {kind:'ambiguous',records:tied.slice(0,4).map(item=>item.record)};
    return {kind:'record',record:best.record};
  }
  return Object.freeze({destinations,normalize,validate,lookup});
});
