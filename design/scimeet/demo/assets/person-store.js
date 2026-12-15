/* Shared public person records. Drafts and private recommendation needs stay in app.js. */
(function (global) {
  'use strict';

  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const text = (value, limit) => typeof value === 'string' ? value.slice(0, limit).trim() : '';
  const strings = (value, limit = 50, length = 120) => [...new Set(
    (Array.isArray(value) ? value : []).slice(0, limit).map(item => text(item, length)).filter(Boolean)
  )];
  function copy(value) {
    if (Array.isArray(value)) return value.map(copy);
    if (isObject(value)) {
      const result = {};
      for (const key of Object.keys(value)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
        result[key] = copy(value[key]);
      }
      return result;
    }
    return value;
  }
  function url(value) {
    const candidate = text(value, 2000);
    try {
      const parsed = new URL(candidate);
      return ['https:', 'http:'].includes(parsed.protocol) ? parsed.href : '';
    } catch (_) { return ''; }
  }
  const paperTextFields = {
    id: 180, title: 1000, originalTitle: 1000, date: 40, dateLabel: 80,
    year: 20, venue: 600, journal: 600, volume: 40, issue: 30,
    articleNumber: 100, abstract: 16000, abstractLabel: 80, sourceLabel: 160, doi: 200
  };
  function papers(value) {
    const seen = new Set();
    return (Array.isArray(value) ? value : []).slice(0, 200).map(item => {
      const source = typeof item === 'string' ? {title: item} : isObject(item) ? item : {};
      const paper = {};
      for (const [key, limit] of Object.entries(paperTextFields)) {
        paper[key] = key === 'year' && typeof source.year === 'number' && Number.isFinite(source.year)
          ? String(source.year).slice(0, limit) : text(source[key], limit);
      }
      paper.venue = paper.venue || paper.journal;
      paper.authors = Array.isArray(source.authors)
        ? strings(source.authors, 100, 200).join(', ').slice(0, 6000) : text(source.authors, 6000);
      paper.sourceUrl = url(source.sourceUrl || source.url);
      paper.abstractSourceUrl = url(source.abstractSourceUrl);
      paper.isIllustrative = source.isIllustrative === true;
      return paper;
    }).filter(paper => {
      const key = paper.title.toLocaleLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  global.createSciMeetPersonStore = function createSciMeetPersonStore(data, savedRecords = {}) {
    const source = isObject(data) ? data : {};
    const trackMap = new Map((Array.isArray(source.tracks) ? source.tracks : [])
      .filter(track => isObject(track) && text(track.id, 80)).map(track => [track.id, copy(track)]));
    const labels = isObject(source.conferenceTagLabels) ? source.conferenceTagLabels : {};
    const base = new Map();
    const records = new Map();
    const exampleOwner = 'person-wu-hengan';
    const examples = papers(source.profilePublicationExamples);
    const exampleKeys = new Set(examples.flatMap(paper => [paper.title, paper.originalTitle, paper.doi, paper.id])
      .filter(Boolean).map(value => value.toLocaleLowerCase()));
    const publicTextFields = {name: 40, affiliation: 160, role: 80, email: 160, bio: 12000, customInterests: 2000};
    const publicFields = [...Object.keys(publicTextFields), 'publicationRecords', 'publicationList',
      'researchManual', 'conferenceTags', 'tracks', 'receiptTracks'];
    const normalizedName = value => text(value, 40).normalize('NFKC').replace(/\s+/g, '');
    const normalizedUnit = value => text(value, 160).normalize('NFKC')
      .replace(/\s+/g, '').replace(/中科大/g, '中国科学技术大学').toLocaleLowerCase();
    const signature = person => normalizedName(person.name) + '\u001f' + normalizedUnit(person.affiliation);
    const validTracks = value => strings(value, 50, 80).filter(id => trackMap.has(id));
    function tagLabel(id) {
      if (id.startsWith('track:')) {
        const track = trackMap.get(id.slice(6));
        return track ? text(track.profileLabel || track.shortName || track.name, 160) : '';
      }
      return own(labels, id) ? text(labels[id], 160) : '';
    }
    const validTags = value => strings(value, 80, 100).filter(id => tagLabel(id));
    function ownedPapers(value, id) {
      return papers(value).filter(paper => id === exampleOwner || !paper.isIllustrative ||
        ![paper.title, paper.originalTitle, paper.doi, paper.id]
          .some(key => key && exampleKeys.has(key.toLocaleLowerCase())));
    }
    function materialize(input) {
      const person = copy(input);
      const id = text(person.id, 180);
      person.id = id;
      for (const [field, limit] of Object.entries(publicTextFields)) person[field] = text(person[field], limit);
      person.role = person.role || (source.locale === 'en' ? 'Attendee' : '参会者');
      person.keywords = strings(person.keywords);
      person.conferenceTags = validTags(person.conferenceTags);
      person.tracks = validTracks(person.tracks);
      person.receiptTracks = validTracks(person.receiptTracks);
      person.works = ownedPapers(person.works, id);
      person.publicationRecords = ownedPapers(Array.isArray(person.publicationRecords) ? person.publicationRecords : person.works, id);
      person.publicationList = ownedPapers(Array.isArray(person.publicationList) ? person.publicationList :
        id === exampleOwner && examples.length ? examples : person.publicationRecords, id);
      person.researchManual = person.researchManual === true;
      return person;
    }
    for (const list of [source.people, source.demoIdentities, source.providedIdentities, source.reportSpeakers]) {
      for (const item of Array.isArray(list) ? list : []) {
        if (!isObject(item)) continue;
        const id = text(item.id, 180);
        if (!id || base.has(id)) continue;
        base.set(id, materialize({...item, id}));
      }
    }
    const recommendedIds = [...new Set((Array.isArray(source.people) ? source.people : [])
      .map(person => person && text(person.id, 180)).filter(id => base.has(id)))];
    const current = id => records.get(id) || base.get(id) || null;
    const allIds = () => [...new Set([...base.keys(), ...records.keys()])];

    function stableLocalId(person) {
      // Two deterministic 32-bit hashes keep the same identity stable across reloads.
      const key = signature(person);
      let first = 0x811c9dc5;
      let second = 0x9e3779b9;
      for (let i = 0; i < key.length; i += 1) {
        first = Math.imul(first ^ key.charCodeAt(i), 0x01000193);
        second = Math.imul(second ^ key.charCodeAt(i), 0x85ebca6b);
      }
      const stem = 'local-person-' + (first >>> 0).toString(16).padStart(8, '0') +
        (second >>> 0).toString(16).padStart(8, '0');
      let id = stem;
      let suffix = 1;
      while (current(id) && signature(current(id)) !== key) id = stem + '-' + suffix++;
      return id;
    }
    function publicSnapshot(person) {
      const result = {id: person.id};
      for (const key of publicFields) result[key] = copy(person[key]);
      return result;
    }
    function mergePublic(id, incoming) {
      const inherited = base.get(id);
      const previous = current(id) || {id, keywords: [], works: []};
      const person = copy(previous);
      person.id = id;
      for (const [field, limit] of Object.entries(publicTextFields)) {
        if (typeof incoming[field] === 'string') person[field] = text(incoming[field], limit);
      }
      if (Array.isArray(incoming.publicationRecords)) person.publicationRecords = ownedPapers(incoming.publicationRecords, id);
      if (Array.isArray(incoming.publicationList)) person.publicationList = ownedPapers(incoming.publicationList, id);
      else if (own(incoming, 'publicationList') || Array.isArray(incoming.publicationRecords) || !Array.isArray(person.publicationList)) {
        person.publicationList = id === exampleOwner && examples.length ? copy(examples) :
          copy(person.publicationRecords || person.works || []);
      }
      if (typeof incoming.researchManual === 'boolean') person.researchManual = incoming.researchManual;
      // Conference roles are imported facts, never guessed from names or draft preferences.
      person.conferenceTags = copy(inherited?.conferenceTags || previous.conferenceTags || []);
      person.tracks = copy(inherited?.tracks || previous.tracks || []);
      person.receiptTracks = copy(inherited?.receiptTracks || previous.receiptTracks || []);
      return materialize(person);
    }

    // Only known public fields are read from storage. Private needs and arbitrary metadata are ignored.
    if (isObject(savedRecords)) {
      for (const key of Object.keys(savedRecords).slice(0, 500)) {
        const incoming = savedRecords[key];
        if (!isObject(incoming) || !text(incoming.name, 40) || !text(incoming.affiliation, 160)) continue;
        if (!base.has(key) && !/^local-person-[a-f0-9]{16}(?:-\d+)?$/.test(key)) continue;
        if (base.has(key) && signature(incoming) !== signature(base.get(key))) continue;
        records.set(key, mergePublic(key, incoming));
      }
    }

    function get(id) {
      const person = typeof id === 'string' ? current(id) : null;
      return person ? copy(person) : null;
    }
    function identities() { return allIds().map(get); }
    function recommendedPeople() { return recommendedIds.map(get); }
    function talks() {
      return (Array.isArray(source.talks) ? source.talks : []).map(item => {
        const talk = copy(item);
        const person = talk.type !== 'activity' && typeof talk.speakerId === 'string' ? current(talk.speakerId) : null;
        if (person) {
          talk.speaker = person.name;
          talk.affiliation = person.affiliation;
          talk.speakerEmail = person.email;
        }
        return talk;
      });
    }
    function tags(personOrId) {
      const supplied = isObject(personOrId) ? personOrId : null;
      const person = supplied || (typeof personOrId === 'string' ? current(personOrId) : null);
      if (!person) return [];
      const canonical = current(person.personId || person.id);
      const conferenceTags = canonical ? canonical.conferenceTags : person.conferenceTags;
      const receipts = canonical ? canonical.receiptTracks : person.receiptTracks;
      return [...new Set([...validTags(conferenceTags), ...validTracks(receipts).map(id => 'track:' + id)])]
        .map(id => ({id, label: tagLabel(id)}));
    }
    function commit(profile) {
      if (!isObject(profile) || !text(profile.name, 40) || !text(profile.affiliation, 160)) return null;
      const key = signature(profile);
      const requestedId = text(profile.personId || profile.id, 180);
      const requested = current(requestedId);
      // An ID whose name/unit no longer agrees must not overwrite another person's record.
      let id = requested && signature(requested) === key ? requestedId :
        allIds().find(candidate => signature(current(candidate)) === key);
      if (!id) id = stableLocalId(profile);
      const person = mergePublic(id, profile);
      records.set(id, person);
      return copy(person);
    }
    function cleanPublications(value, personId) { return copy(ownedPapers(value, personId)); }
    function snapshot() {
      const result = {};
      for (const [id, person] of records) result[id] = publicSnapshot(person);
      return result;
    }
    return Object.freeze({get, identities, recommendedPeople, talks, tags, commit, cleanPublications, snapshot});
  };
})(window);
