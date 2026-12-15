// The handoff has a closed set of tracks and sample sessions. Rank locally and
// preserve the same result IDs when the interface language changes.
(() => {
  'use strict';
  const all = window.SCIMEET_PROGRAMS;
  const visitorId = 'person-fengxian-su';
  const index = list => new Map(list.map(item => [item.id, item]));
  const libraries = {};
  for (const lang of ['en', 'zh']) {
    const data = all[lang];
    libraries[lang] = index([...data.people,...data.reportSpeakers,...data.demoIdentities,
      ...data.providedIdentities,...data.tracks,...data.talks]);
  }
  const text = item => item ? [item.id, item.name, item.speaker, item.title,
    item.affiliation, item.role, item.bio, item.shortName, item.customInterests,
    ...(item.chairs || []), ...(item.keywords || [])].filter(Boolean).join(' ') : '';
  const normalize = value => String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[-‐‑–]/g,' ').replace(/\s+/g,' ').trim();
  const entries = [...libraries.en].map(([id, item]) => [id, normalize(
    text(item) + ' ' + text(libraries.zh.get(id)) +
    (item.affiliation?.includes('University of Science and Technology of China') ? ' USTC 中科大' : ''))]);
  const search = new Map(entries);
  function searchText(id) {
    return search.get(id) || '';
  }
  const scores = {
    person: {
      peers: ['person-wang-dongdong','person-ni-yong','person-zhou-huanlin'],
      collaboration: ['person-si-ting','person-qu-shaoxing','person-liu-liwu','person-ding-hu'],
      mentors: ['person-ni-yong','person-wang-dongdong','person-wu-hengan'],
      experiment: ['person-si-ting','person-liu-liwu','person-qu-shaoxing'],
      modeling: ['person-fu-zhuojia','person-zhou-huanlin','person-wang-dongdong']
    },
    talk: {
      methods: ['oral-d3-fem','oral-d3-error','oral-c3-benchmark','oral-d1-fracture'],
      problem: ['keynote-validation','oral-d1-fracture','oral-d3-error','oral-c2-reduction'],
      frontier: ['keynote-physics-learning','keynote-multiscale','oral-c1-uncertainty'],
      cross: ['oral-c3-coupling','oral-c2-reduction','oral-d2-lattice','oral-c3-benchmark']
    }
  };
  const topics = [
    [/fractur|crack|phase field|damage|断裂|相场|裂纹|损伤/, ['D1','D3']],
    [/cut cell|numerical|element|\bfem\b|computational|mesh|有限元|切割单元|数值|计算力学|网格/, ['D3']],
    [/acoustic|ultraso|combust|fluid|flow|droplet|flame|声|液滴|流体|流动|燃烧|火焰/, ['C3']],
    [/dynamics|robot|gait|walk|vibrat|步态|振动|行走|机器人|动力学/, ['C2']],
    [/machine learning|network|surrogate|physics informed|机器学习|代理|神经网络/, ['C1']],
    [/lattice|topology|点阵|拓扑/, ['D2']],
    [/molecular|multiscale|跨尺度|多尺度|分子/, ['D4']],
    [/tissue|biomech|生物|组织/, ['C4']]
  ];
  const stop = new Set('the and with have like looking for could should can would interested your about from who how want learn find meet methods this that'.split(' '));
  function create(lang) {
    const data = all[lang];
    const guest = data.providedIdentities[0];
    const person = index(data.suggestions.people), talk = index(data.suggestions.talks);
    const tips = {person, talk};
    const order = {};
    for (const kind of ['person','talk']) {
      order[kind] = new Map([...tips[kind].keys()].map((id,i)=>[id, i]));
    }
    function tip(item, kind, profile) {
      return profile?.personId === visitorId ? tips[kind]?.get(item.id) : null;
    }
    function orderItems(items, kind, profile) {
      const isPerson = kind === 'person';
      const note = normalize(profile[isPerson ? 'personNeedNote' : 'talkNeedNote']);
      const choices = profile[isPerson ? 'personQuickNeeds' : 'talkQuickNeeds'] || [];
      const changed = profile.customInterests !== guest.customInterests || profile.bio !== guest.bio;
      const interests = changed ? normalize(profile.customInterests + ' ' + profile.bio) : '';
      const tokens = new Set(note.split(/[\s,，.。;；、！？?]+/).filter(w=>w.length>2 && !stop.has(w)));
      const ranked = items.map(item => {
        const priority = order[kind].get(item.id) ?? items.length;
        let score = -priority;
        for (const key of choices) {
          const pos = scores[kind][key]?.indexOf(item.id) ?? -1;
          if (pos >= 0) score += 26 - pos * 4;
        }
        const tracks = isPerson ? item.tracks : [item.track];
        if (isPerson && item.id==='person-si-ting' && /fluid|droplet|flow|流体|流动|液滴/.test(note)) score+=38;
        if (isPerson && item.id==='person-fu-zhuojia' && /ultraso|acoustic|超声|声振/.test(note)) score+=38;
        const content = searchText(item.id);
        for (const [pattern, ids] of topics) {
          const near = ids.some(id=>tracks.includes(id));
          const exact = pattern.test(content);
          if (pattern.test(note)) score += (near ? 28 : 0) + (exact ? 35 : 0);
          if (changed && pattern.test(interests)) score += (near ? 9 : 0) + (exact ? 10 : 0);
        }
        for (const word of tokens) if (content.includes(word)) score += 24;
        return {item,score,priority};
      });
      return ranked.sort((a,b) => b.score-a.score || a.priority-b.priority).map(entry => entry.item);
    }
    return {tip, orderItems};
  }

  // Translate known fields by identity. Never translate or discard a visitor's edits.
  function translateSaved(subject, lang) {
    if (!subject || typeof subject !== 'object' || Array.isArray(subject)) return {};
    const other = lang === 'en' ? 'zh' : 'en';
    const translate = record => {
      if (!record || typeof record !== 'object') return record;
      const id = record.personId || record.id;
      const source = libraries[other].get(id), target = libraries[lang].get(id);
      if (!source || !target) return record;
      const copy = {...record};
      for (const field of ['name','affiliation','role','bio','customInterests','researchLegacyInterests']) {
        const key = field === 'researchLegacyInterests' ? 'customInterests' : field;
        if (target[key] && copy[field] === source[key]) copy[field] = target[key];
      }
      const from = [...(source.works || [])], to = [...(target.works || [])];
      if (id === 'person-wu-hengan') {
        from.push(...all[other].profilePublicationExamples);
        to.push(...all[lang].profilePublicationExamples);
      }
      for (const field of ['publicationRecords','publicationList']) {
        if (!Array.isArray(record[field])) continue;
        copy[field] = record[field].map(work => {
          if (!work || typeof work !== 'object') return work;
          const pos = from.findIndex(p => work.id ? p.id === work.id : p.title === work.title);
          return pos >= 0 && to[pos] ? to[pos] : work;
        });
      }
      return copy;
    };
    const pack = {...subject,profile:translate(subject.profile),draft:translate(subject.draft)};
    if (subject.identitySwitchBackup) {
      pack.identitySwitchBackup = {...subject.identitySwitchBackup,
        profile:translate(subject.identitySwitchBackup.profile),draft:translate(subject.identitySwitchBackup.draft)};
    }
    if (subject.peopleRecords && typeof subject.peopleRecords === 'object') {
      pack.peopleRecords = Object.fromEntries(Object.entries(subject.peopleRecords)
        .map(([key,record])=>[key,translate(record)]));
    }
    if (pack.profile?.personId && pack.profile?.name) pack.resolvedIdentity=pack.profile.name+'|'+pack.profile.affiliation;
    return pack;
  }
  window.SciMeetPersonal = Object.freeze({create, translateSaved, searchText, normalize, visitorId});
})();
