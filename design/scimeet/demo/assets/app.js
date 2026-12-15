/* SciMeet conference demo. Static, local-only; no API calls or account registration. */
(() => {
  'use strict';
  const settings = new URLSearchParams(location.search);
  const preferenceKey = 'scimeet-fengxian-language';
  const storageKey = 'scimeet-fengxian-profile-v2';
  const personal = window.SciMeetPersonal;
  const programs = window.SCIMEET_PROGRAMS;
  function readLocal(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  const preferred = settings.get('lang') || readLocal(preferenceKey);
  if (!programs || !personal || typeof window.createSciMeetPersonStore !== 'function') {
    document.getElementById('appView').textContent = 'Please reload the conference program. 请重新加载会议日程。';
    return;
  }
  // Mount the original conference controls with a different locale in the same frame.
  // A single abort removes the old document and history listeners before remounting.
  function mount(lang, session = null) {
  const en = lang === 'en';
  const L = (english, chinese) => en ? english : chinese;
  const controller = new AbortController();
  const listen = (node,type,handler) => node.addEventListener(type, handler, {signal:controller.signal});
  const matches = personal.create(lang);
  const D = programs[lang];
  const examplePersonId = personal.visitorId;
  const RECOMMENDATION_LIMIT = 10;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  document.documentElement.lang = L('en','zh-CN');
  $('.skip-link').textContent = L('Skip to content','跳到主要内容');
  $('.brand').setAttribute('aria-label',L('SciMeet, back to program','科遇，返回会议日程'));
  $('.brand-word strong').textContent = L('East China Conference on Solid Mechanics', D.conference.title);
  $('#bottomNav').setAttribute('aria-label',L('Main navigation','主要导航'));
  $('.language-switch').setAttribute('aria-label',L('Language','语言'));
  for (const btn of $$('[data-lang]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    listen(btn,'click',()=>switchLanguage(btn.dataset.lang));
  }
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const iconPaths = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2m-8 3h2"/>',
    spark: '<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4Z"/><path d="M20 2v4m-2-2h4"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    edit: '<path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m13 6 5 5"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
    book: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.5 6a7 7 0 0 1 11.8 1L20 12M4 12l1.7 5A7 7 0 0 0 17.5 18"/>',
    heart: '<path d="M20.5 5.5a5 5 0 0 0-7 0L12 7l-1.5-1.5a5 5 0 0 0-7 7L12 21l8.5-8.5a5 5 0 0 0 0-7Z"/>',
    layers: '<path d="m12 3 10 5-10 5L2 8Zm-10 10 10 5 10-5M2 18l10 5 10-5"/>',
    leaf: '<path d="M20 3c-8-1-16 3-16 10a7 7 0 0 0 7 7c7 0 8-9 9-17ZM4 21 15 10"/>',
  };
  const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.spark}</svg>`;

  const profileShowcase = examplePersonId && ['papers','detail'].includes(new URLSearchParams(location.search).get('showcase')) ? new URLSearchParams(location.search).get('showcase') : '';

  const tabNames = {schedule:L("Program", "首页"), profile:L("Profile", "个人资料"), people:L("People", "学者推荐"), reports:L("Talks", "报告推荐")};
  // These profile questions are not finalized. Keep their saved values for compatibility only.
  const profileQuestionsEnabled = false;
  const routeTab = tab => tab === 'match' ? 'people' : tab === 'search' || tabNames[tab] ? tab : 'schedule';
  const goals = ['寻找联合研究伙伴', '讨论具体研究问题', '交流计算或实验方法', '寻找数据或验证资源', '拓展跨学科交流'];
  const focusOptions = {deep:'深入已有研究方向',cross:'拓展交叉领域',complementary:'寻找方法与应用互补',other:'其他：自己填'};
  const personNeedOptions = {
    experiment:{label:'实验与数据支持',words:['实验','测试','测量','表征','数据','验证'],question:'应怎样设计实验、选择观测量，并检验结论的可靠性？'},
    theory:{label:'理论与机理分析',words:['理论','机理','本构','物理','分析'],question:'哪些关键假设或作用机制值得优先分析和验证？'},
    computation:{label:'建模与算法交流',words:['计算','数值','模型','建模','算法','有限元','学习'],question:'如何选择模型和算法，并评估计算精度与代价？'},
    application:{label:'工程应用验证',words:['工程','应用','结构','可靠性','服役'],question:'哪些实际工况和工程约束会影响研究方法的适用性？'},
    collaboration:{label:'跨方向合作',words:['多尺度','耦合','交叉','生物','数据','实验','计算'],question:'双方的方法或研究对象可以在哪个具体问题上互补？'},
    other:{label:'其他：自己填',words:[]}
  };
  const talkNeedOptions = {
    methods:{label:'新方法与工具',words:['方法','算法','模型','建模','计算','数值','设计'],question:'这一方法需要哪些输入和前提，如何迁移到自己的研究对象？'},
    validation:{label:'实验与验证思路',words:['实验','验证','测试','测量','数据','表征','辨识'],question:'应选择哪些实验或对照算例，检验报告中方法的有效性？'},
    frontier:{label:'领域进展与新问题',words:['前沿','进展','挑战','新型','新方法'],question:'这一研究目前最关键的未解决问题是什么？'},
    cross:{label:'跨领域启发',words:[],question:'报告中的思路迁移到自己的领域时，需要调整哪些假设？'},
    application:{label:'工程应用案例',words:['工程','应用','结构','可靠性','服役','疲劳'],question:'方法在真实工况下受哪些条件限制，如何评价实际效果？'},
    other:{label:'其他：自己填',words:[]}
  };
  // Optional choices and handwritten needs are stored separately and applied together.
  const recommendationQuickOptions = {
    person:[
      {id:'peers',label:L("Peers", "找同行"),text:L("Meet researchers working on related problems", "认识研究方向相近的老师和同学")},
      {id:'collaboration',label:L("Collaborate", "找合作"),text:L("Find collaborators with complementary methods", "寻找跨方向或实验、理论、仿真方法互补的合作者")},
      {id:'mentors',label:L("Mentors", "找导师"),text:L("Find potential mentors and research groups", "认识和我研究背景相符的导师和课题组")},
      {id:'experiment',label:L("Experiments", "实验验证"),text:L("Meet researchers who can help with measurement and validation", "认识做实验测量和模型验证的研究者")},
      {id:'modeling',label:L("Modeling", "计算建模"),text:L("Discuss numerical methods and computational models", "交流数值方法与计算模型")}
    ],
    talk:[
      {id:'frontier',label:L("Frontiers", "了解前沿"),text:L("Explore recent advances", "了解相关研究方向的最新进展")},
      {id:'methods',label:L("Methods", "学习方法"),text:L("Learn new numerical and experimental methods", "学习可借鉴的计算方法与实验验证思路")},
      {id:'problem',label:L("My project", "解决问题"),text:L("Find approaches for a current problem", "想听能解决当前课题难题的报告")},
      {id:'cross',label:L("New fields", "拓展方向"),text:L("Explore a new area", "寻找能启发下一步研究的新思路")}
    ]
  };
  function cleanQuickNeeds(value, kind) {
    const legacyPersonNeeds = {teachers:'peers',students:'peers',complementary:'collaboration',cross:'collaboration'};
    const legacyNeeds = kind === 'person' ? legacyPersonNeeds : {validation:'methods'};
    const ids = Array.isArray(value) ? value.map(id => Object.hasOwn(legacyNeeds,id) ? legacyNeeds[id] : id) : [];
    return [...new Set(ids.filter(id => recommendationQuickOptions[kind].some(option => option.id === id)))];
  }
  function selectedQuickNeeds(profile, kind) {
    return cleanQuickNeeds(profile?.[kind === 'person' ? 'personQuickNeeds' : 'talkQuickNeeds'],kind);
  }
  const legacyGoals = {'寻找合作伙伴':'寻找联合研究伙伴','了解前沿方向':'讨论具体研究问题','交流研究方法':'交流计算或实验方法'};
  let saved = {};
  try {
    const record = session?.saved || (!profileShowcase && JSON.parse(readLocal(storageKey) || '{}')) || {};
    saved = record.locale === lang ? record : personal.translateSaved(record, lang);
  } catch { saved = {}; }
  if (typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  const personStore = window.createSciMeetPersonStore(D,saved.peopleRecords);
  const types = {keynote:L("Plenary", "大会报告"), oral:L("Oral", "口头报告"), poster:L("Poster", "墙报交流"), activity:L("Program", "会议安排")};
  const trackOf = id => D.tracks.find(t => t.id === id);
  const identityPool = () => personStore.identities();
  const personOf = id => personStore.get(id);
  const allTalks = () => personStore.talks();
  const normalizeUnit = value => String(value || '').replace(/\s+/g,'').replace(/中科大/g,'中国科学技术大学');
  const talkOf = id => allTalks().find(t => t.id === id);
  const researchTerms = [
    [L("Peridynamics", "近场动力学"),['peridynamic','近场动力学']],
    [L("Phase-field fracture", "相场断裂"),['phase-field','相场断裂']],
    [L("Inverse design", "结构逆向设计"),['inverse design','逆向设计']],
    [L("Slender structures", "细长结构力学"),['slender structure','elastic rod','细长结构','弹性杆']],
    [L("Fracture and damage", "断裂与损伤"),['fracture','damage','断裂','损伤']],
    [L("Machine learning in mechanics", "机器学习与力学"),['machine learning','neural network','机器学习','神经网络','物理约束学习']],
    [L("Multiscale mechanics", "多尺度力学"),['multiscale','cross-scale','多尺度','跨尺度']],
    [L("Molecular dynamics", "分子动力学"),['molecular dynamics','分子动力学']],
    [L("Computational mechanics", "计算力学"),['computational mechanics','数值方法','计算力学','数值计算']],
    [L("Finite elements", "有限元方法"),['finite element','有限元']],
    [L("Experimental mechanics", "实验力学"),['experimental mechanics','实验力学']],
    [L("Fluid–structure interaction", "流固耦合"),['fluid-structure','流固耦合']],
    [L("Biomechanics", "生物力学"),['biomechanics','生物力学']],
    [L("Nonlinear dynamics", "非线性动力学"),['nonlinear dynamics','非线性动力学']]
  ];
  const safeSourceUrl = value => {
    if (typeof value !== 'string' || value.length > 2000) return '';
    try { const url = new URL(value); return ['https:','http:'].includes(url.protocol) ? url.href : ''; } catch (_) { return ''; }
  };
  function normalizePublicationRecords(p, identity) {
    const imported = Array.isArray(identity?.publicationRecords) ? identity.publicationRecords : Array.isArray(identity?.works) ? identity.works : [];
    const legacy = typeof p.publications === 'string' ? p.publications.slice(0,6000).split(/\r?\n/).filter(line => line.trim()).map(title => ({title,sourceLabel:L("Added locally", "手动补充")})) : [];
    const rows = Array.isArray(p.publicationRecords) ? p.publicationRecords : [...imported,...legacy];
    const seen = new Set();
    return rows.slice(0,200).map(row => {
      const work = typeof row === 'string' ? {title:row} : row && typeof row === 'object' ? row : {};
      const text = (key,max) => typeof work[key] === 'string' ? work[key].slice(0,max).trim() : '';
      return {id:text('id',180),doi:text('doi',200),originalTitle:text('originalTitle',1000),title:text('title',1000),date:text('date',40),dateLabel:text('dateLabel',40),volume:text('volume',40),issue:text('issue',30),articleNumber:text('articleNumber',60),year:typeof work.year === 'number' && Number.isFinite(work.year) ? String(work.year) : text('year',20),venue:text('venue',600) || text('journal',600),authors:Array.isArray(work.authors) ? work.authors.filter(a => typeof a === 'string').join(', ').slice(0,3000) : text('authors',3000),abstract:text('abstract',8000),abstractLabel:text('abstractLabel',50),sourceLabel:text('sourceLabel',100),sourceUrl:safeSourceUrl(work.sourceUrl || work.url),abstractSourceUrl:safeSourceUrl(work.abstractSourceUrl),isIllustrative:work.isIllustrative === true};
    }).filter(work => { const key = work.title.toLowerCase(); if (!key || seen.has(key)) return false; seen.add(key); return true; });
  }
  function deriveResearchDirections(bio, papers, identity) {
    // Local demo extraction; the source text and papers stay separate from this derived result.
    const original = [...D.people,...(D.demoIdentities || []),...(D.providedIdentities || []),...(D.reportSpeakers || [])].find(person => person.id === identity?.id);
    const homepageKeywords = bio && bio === original?.bio && Array.isArray(original.keywords) ? original.keywords.filter(word => typeof word === 'string') : [];
    const text = [bio,...homepageKeywords,...papers.flatMap(paper => [paper.title,paper.abstract])].join(' ').toLowerCase();
    const labels = researchTerms.filter(([,words]) => words.some(word => text.includes(word))).map(([label]) => label);
    const knownTerms = [...new Set(identityPool().flatMap(person => person.keywords || []))].filter(word => typeof word === 'string' && word.length > 1 && text.includes(word.toLowerCase()));
    return [...new Set([...homepageKeywords,...labels,...knownTerms])].slice(0,10).join(en ? ', ' : '、').slice(0,500);
  }
  // A direct review link opens a populated example without replacing the regular profile.
  if (!saved.profile && !saved.identitySwitchBackup && !saved.draft) {
    const person = personOf(examplePersonId);
    if (person) saved = {profile:{...D.demoProfile,publicationList:person.works,publicationRecords:person.works},
      draft:null,draftStep:2,resolvedIdentity:person.name + '|' + person.affiliation};
  }

  function normalizeDraft(p = {}) {
    const str = (key, max) => typeof p[key] === 'string' ? p[key].slice(0,max) : '';
    const tracks = value => [...new Set(Array.isArray(value) ? value.filter(id => trackOf(id)) : [])];
    const needs = (key, options) => [...new Set(Array.isArray(p[key]) ? p[key].filter(id => Object.hasOwn(options,id)) : [])];
    const identity = personOf(p.personId) || identityPool().find(item => item.name === str('name',40).trim() && normalizeUnit(item.affiliation) === normalizeUnit(str('affiliation',100)));
    const publicationRecords = personStore.cleanPublications(normalizePublicationRecords(p,identity),identity?.id || ''), bio = typeof p.bio === 'string' ? str('bio',4000) : String(identity?.bio || '').slice(0,4000);
    const rawPublicationList = Array.isArray(p.publicationList) ? p.publicationList : identity?.publicationList;
    const publicationList = Array.isArray(rawPublicationList) ? personStore.cleanPublications(normalizePublicationRecords({publicationRecords:rawPublicationList}),identity?.id || '') : null;
    const researchManual = typeof p.researchManual === 'boolean' ? p.researchManual : identity?.researchManual === true;
    const academicPapers = (publicationList ?? publicationRecords).filter(paper => !paper.isIllustrative);
    return {personQuickNeeds:selectedQuickNeeds(p,'person'),talkQuickNeeds:selectedQuickNeeds(p,'talk'),personNeeds:needs('personNeeds',personNeedOptions),personNeedNote:str('personNeedNote',500),talkNeeds:needs('talkNeeds',talkNeedOptions),talkNeedNote:str('talkNeedNote',500),name:str('name',40), affiliation:identity?.affiliation || str('affiliation',100), role:identity?.role || str('role',40) || L("Attendee", "参会者"), email:identity?.email || str('email',160), bio, publications:str('publications',6000), publicationRecords, publicationList, researchManual, customInterests:researchManual ? (typeof p.customInterests === 'string' ? str('customInterests',500) : String(identity?.customInterests || '').slice(0,500)) : deriveResearchDirections(bio,academicPapers,identity), researchLegacyInterests:typeof p.researchLegacyInterests === 'string' ? str('researchLegacyInterests',500) : str('customInterests',500), note:str('note',300), personId:identity?.id || '', topics:tracks(p.topics ?? identity?.tracks), conferenceTags:personStore.tags(identity || p).map(tag => tag.id), receiptTracks:tracks(identity?.receiptTracks ?? p.receiptTracks), receiptSource:str('receiptSource',60), topicChoicesSet:p.topicChoicesSet === true, recommendationFocus:Object.hasOwn(focusOptions,p.recommendationFocus) ? p.recommendationFocus : '', goalsOtherSelected:p.goalsOtherSelected === true, goalsOther:str('goalsOther',300), focusOther:str('focusOther',300), goals:[...new Set(Array.isArray(p.goals) ? p.goals.map(g => legacyGoals[g] || g).filter(g => goals.includes(g)) : [])]};
  }
  function hasBackground(p) { return !!(p.topics.length || p.receiptTracks.length || p.customInterests.trim() || p.bio.trim() || p.note.trim()); }
  function activeNeedNote(p, kind) {
    return kind === 'person' ? p.personNeeds.includes('other') ? p.personNeedNote.trim() : '' : p.talkNeeds.includes('other') ? p.talkNeedNote.trim() : '';
  }
  function recommendationIntent(p, kind) {
    const selected = selectedQuickNeeds(p,kind);
    return [activeNeedNote(p,kind),...recommendationQuickOptions[kind].filter(option => selected.includes(option.id)).map(option => option.text)].filter(Boolean).join(en ? ', ' : '；');
  }
  function hasRecommendationContext(p, kind) {
    const needs = kind === 'person' ? p.personNeeds : p.talkNeeds;
    return hasBackground(p) || (profileQuestionsEnabled && needs.some(id => id !== 'other')) || !!recommendationIntent(p,kind);
  }
  function validProfile(p) {
    if (!p || typeof p !== 'object' || p.ready !== true) return null;
    const clean = normalizeDraft(p);
    clean.name = clean.name.trim(); clean.affiliation = clean.affiliation.trim(); clean.customInterests = clean.customInterests.trim();
    if (!clean.name || !clean.affiliation) return null;
    return {...clean,ready:true};
  }
  function commitPublicProfile(profile) {
    const person = personStore.commit(profile);
    return validProfile({...profile,...person,personId:person.id,topics:profile.topics,ready:true});
  }
  const state = {
    tab:routeTab(location.hash.slice(1)),
    searchQuery: session?.searchQuery || '',
    date:session?.date || '2026-10-17', track:session?.track || 'all',
    profile:validProfile(saved.profile),
    corrections:Array.isArray(saved.corrections) ? saved.corrections.filter(x => x && typeof x.text === 'string').slice(-30) : [],
  };
  if (state.profile) state.profile = commitPublicProfile(state.profile);
  let profileDraft = normalizeDraft(saved.draft && typeof saved.draft === 'object' ? saved.draft : saved.profile && typeof saved.profile === 'object' ? saved.profile : {});
  let profileEditing = !!saved.draft || !state.profile;
  let profileStep = [2,3].includes(saved.draftStep) && profileDraft.name.trim() && profileDraft.affiliation.trim() ? 2 : 1;
  let profileCandidates = null;
  let profileNotice = '';
  // Each open section keeps its own Cancel target, even for an empty field or list.
  const beforeEdit = session?.beforeEdit || {};
  let profileBioEditing = Object.hasOwn(beforeEdit,'bio');
  let profileBioBeforeEdit = beforeEdit.bio ?? '';
  let profilePapersExpanded = session?.papersExpanded ?? (profileShowcase !== '');
  let profilePapersEditing = Object.hasOwn(beforeEdit,'publicationList');
  let profilePapersBeforeEdit = Array.isArray(beforeEdit.publicationList)
    ? normalizePublicationRecords({publicationRecords:beforeEdit.publicationList}) : null;
  let profileResearchEditing = Object.hasOwn(beforeEdit,'researchManual');
  let profileResearchBeforeEdit = profileResearchEditing
    ? {customInterests:beforeEdit.customInterests,researchManual:beforeEdit.researchManual} : null;
  let resolvedIdentity = typeof saved.resolvedIdentity === 'string' ? saved.resolvedIdentity : '';
  let pendingTab = ['match','reports','people'].includes(saved.pendingTab) ? routeTab(saved.pendingTab) : null;
  let identityManual = saved.identityManual === true;
  let modalTrigger = null;
  let viewedPersonId = '';
  let viewedPersonPapersExpanded = false;
  let scholarPaperOpen = false;
  let scholarProfileScroll = 0;
  let toastTimer;
  let handledRouteHash = location.hash;
  let storageWarning = false;
  function normalizeRecommendationInputs(inputs) {
    return {
      person:typeof inputs?.person === 'string' ? inputs.person.slice(0,500) : null,
      talk:typeof inputs?.talk === 'string' ? inputs.talk.slice(0,500) : null
    };
  }
  function normalizeIdentitySwitchBackup(backup) {
    const profile = validProfile(backup?.profile);
    if (!profile) return null;
    const draft = backup.draft && typeof backup.draft === 'object' && !Array.isArray(backup.draft) ? backup.draft : profile;
    return {profile,draft:normalizeDraft(draft),recommendationInputs:normalizeRecommendationInputs(backup.recommendationInputs),recommendationSelections:normalizeRecommendationSelections(backup.recommendationSelections)};
  }
  function normalizeRecommendationSelections(selections) {
    return Object.fromEntries(['person','talk'].map(kind => [kind,Array.isArray(selections?.[kind]) ? cleanQuickNeeds(selections[kind],kind) : null]));
  }
  const recommendationInputs = normalizeRecommendationInputs(saved.recommendationInputs);
  const recommendationSelections = normalizeRecommendationSelections(saved.recommendationSelections);
  let identitySwitchBackup = state.profile ? null : normalizeIdentitySwitchBackup(saved.identitySwitchBackup);
  function snapshot() {
    return {locale:lang, peopleRecords:personStore.snapshot(), profile:state.profile,
      draft:profileEditing ? profileDraft : null, draftStep:profileStep, resolvedIdentity, pendingTab,
      identityManual, recommendationInputs, recommendationSelections, identitySwitchBackup, corrections:state.corrections};
  }
  function editorSnapshot(next) {
    // Only the live language switch carries these originals. Leave device storage unchanged.
    const draft = {personId:profileDraft.personId};
    if (profileBioEditing) draft.bio = profileBioBeforeEdit;
    if (profilePapersEditing) draft.publicationList = profilePapersBeforeEdit;
    if (profileResearchEditing) Object.assign(draft, profileResearchBeforeEdit);
    return personal.translateSaved({draft},next).draft;
  }
  function switchLanguage(next) {
    if (next === lang || !['en','zh'].includes(next)) return;
    const saved = snapshot();
    const y = window.scrollY;
    try { localStorage.setItem(preferenceKey,next); } catch { /* Browsing without storage is supported. */ }
    if (settings.has('lang')) {
      settings.set('lang',next);
      history.replaceState(null,'','?'+settings+location.hash);
    }
    clearTimeout(toastTimer);
    $('#toast').classList.remove('visible');
    controller.abort();
    mount(next,{saved,searchQuery:state.searchQuery,date:state.date,track:state.track,
      papersExpanded:profilePapersExpanded,beforeEdit:editorSnapshot(next)});
    document.querySelector('[data-lang="'+next+'"]').focus({preventScroll:true});
    window.scrollTo({top:y,behavior:'instant'});
  }
  function persist() {
    if (profileShowcase) return;
    try { localStorage.setItem(storageKey, JSON.stringify(snapshot())); }
    catch (_) { if (!storageWarning) { storageWarning = true; toast(L("Changes will last for this session only.", "浏览器未允许保存，当前页面仍可正常使用。")); } }
  }
  function toast(message) {
    const el = $('#toast'); el.textContent = message; el.classList.add('visible');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3300);
  }
  function dateLabel(date) {
    const m=Number(date.slice(5,7)), day=Number(date.slice(8,10));
    return L('Oct '+day, m+'月'+day+'日');
  }
  function trackLabel(id) { return trackOf(id)?.shortName || trackOf(id)?.name || (id === 'plenary' ? L("Plenary", "大会报告") : L("Program", "会议安排")); }
  function tag(label, tone = '') { return `<span class="tag ${tone}">${escape(label)}</span>`; }
  function avatar(person, size = '') { return `<span class="avatar ${size}" aria-hidden="true">${escape(person?.initials || person?.name?.slice(-2) || L('S','科'))}</span>`; }
  function footer() { return ''; }
  function renderNav() {
    $('#bottomNav').innerHTML = Object.entries(tabNames).map(([key,label], i) => `<button class="nav-item" data-action="nav" data-tab="${key}" ${state.tab === key ? 'aria-current="page"' : ''}><span class="nav-icon">${icon(['calendar','user','people','book'][i])}</span><span class="nav-label">${label}</span></button>`).join('');
    $('#bottomNav').hidden = state.tab === 'search';
  }

  function navigate(tab) {
    const next = routeTab(tab);
    if ($('#appModal').open) closeModal(true);
    state.tab = next;
    if (location.hash !== '#' + next) history.pushState(null,'','#' + next);
    render(); window.scrollTo({top:0,behavior:'instant'});
  }
  function render() {
    if (location.hash === '#match') history.replaceState(null,'','#people');
    renderNav(); document.title = (tabNames[state.tab] || L("Search", "信息搜索")) + ' · ' + 'SciMeet · ECCSM-23';
    $('#appView').innerHTML = (state.tab === 'schedule' ? schedulePage() : state.tab === 'profile' ? profilePage() : state.tab === 'search' ? searchPage() : recommendationPage()) + footer();
    handledRouteHash = location.hash;
  }
  function conferenceOverview() {
    const c = D.conference;
    const stats = [
      {value:c.dates.length,label:L('Days','会议天数')},
      {value:D.tracks.length,label:L('Tracks','分会场')},
      {value:D.talks.filter(t=>t.type!=='activity').length,label:L('Sample talks','示例报告')}
    ];
    return `<section class="conference-overview" aria-labelledby="conferenceTitle"><div class="conference-banner"><div class="conference-banner-copy"><h1 id="conferenceTitle">${en ? escape(c.title) : escape(c.title).replace("暨", "<br>暨")}</h1><div class="conference-banner-meta"><span>${icon('calendar')}${L("Oct 16–18, 2026", "2026年10月16日—18日")}</span><span>${icon('pin')}${escape(c.venue)}</span></div></div></div><div class="overview-heading"><div class="overview-title"><h2>${L("At a glance", "会议概览")}</h2></div><button class="text-link" data-action="conference-info">${L("Details", "查看详情")}${icon('chevron')}</button></div><div class="overview-stats">${stats.map(stat => `<div><strong>${escape(stat.value)}</strong><span>${escape(stat.label)}</span></div>`).join('')}</div></section>`;
  }
  function conferenceInfo() {
    const c = D.conference;
    const chair = typeof c.chair === 'string' ? c.chair : [c.chair?.name,c.chair?.affiliation].filter(Boolean).join(' · ');
    openModal(L("Conference details", "会议信息"), `<div class="talk-eyebrow">${tag(L("Second circular", "第二轮通知"),'blue')}</div><h2 class="detail-title">${escape(c.title)}</h2><div class="detail-section"><h3>${L("Date and venue", "时间与地点")}</h3><p>${L("October 16–18, 2026", "2026年10月16日至18日")}</p><p>${escape(c.venue)}<br>${escape(c.address)}</p></div><div class="detail-section"><h3>${L("Conference chair", "会议主席")}</h3><p>${escape(chair)}</p></div><div class="detail-section"><h3>${L("Organizers", "承办单位")}</h3><p>${(c.organizers || []).map(escape).join('<br>')}</p></div><div class="detail-section"><h3>${L("Hosts", "主办单位")}</h3><p>${(c.hosts || []).map(escape).join(en ? ', ' : '、')}</p></div><div class="detail-section"><h3>${L("Program", "会议安排")}</h3>${(c.agenda || []).map(a => `<div class="work-item"><strong>${dateLabel(a.date)} · ${escape(a.period)}</strong><small>${escape(a.title)}</small></div>`).join('')}</div><div class="detail-section"><h3>${L("Tracks and chairs", "专题与分会主席")}</h3>${D.tracks.map(t => `<div class="work-item"><strong>${escape(t.id)} ${escape(t.name)}</strong><small>${(t.chairs || []).map(escape).join(en ? ', ' : '、')}</small></div>`).join('')}</div><p class="form-help">${L("Tracks and dates follow the September 4 circular. The talks, speakers, times and rooms in this demo are illustrative.", "会议日期及分会主题依据 9 月 4 日发布的第二轮通知。具体报告、报告人、时段和会场为演示样例。")}</p>`, L("<button class=\"button primary\" data-action=\"close\">Back to program</button>", "<button class=\"button primary\" data-action=\"close\">返回日程</button>"));
  }
  function schedulePage() {
    return `${conferenceOverview()}${state.profile ? `<button class="guest-link" data-action="nav" data-tab="profile">${icon('user')}<strong>${escape(state.profile.name)}</strong><span>${L("View profile", "查看资料")}</span>${icon('chevron')}</button>` : ''}<button class="home-search-entry" data-action="nav" data-tab="search" aria-label="${L("Search people, affiliations, talks or topics", "搜索姓名、单位、报告或研究方向")}">${icon('search')}<span>${L("Names, topics, talks", "搜索姓名、单位、报告或研究方向")}</span>${icon('chevron')}</button><section class="schedule-panel" aria-labelledby="scheduleTitle"><div class="schedule-panel-heading"><h2 id="scheduleTitle">${L("Schedule", "会议日程")}</h2><label class="field-inline schedule-filter"><span class="visually-hidden">${L("Filter by track", "分会筛选")}</span><select id="scheduleTrack"><option value="all" ${state.track === 'all' ? 'selected' : ''}>${L("All tracks", "全部会场")}</option><option value="plenary" ${state.track === 'plenary' ? 'selected' : ''}>${L("Plenary", "大会报告")}</option>${D.tracks.map(t => `<option value="${t.id}" ${state.track === t.id ? 'selected' : ''}>${t.id} ${escape(t.shortName)}</option>`).join('')}</select></label></div><div class="date-tabs" role="tablist" aria-label="${L("Conference dates", "会议日期")}">${D.conference.dates.map(date => `<button class="date-tab" role="tab" aria-selected="${state.date === date}" data-action="date" data-date="${date}"><span class="date-day">${dateLabel(date)}</span></button>`).join('')}</div><div id="scheduleResults">${scheduleResults()}</div></section>`;
  }
  function filteredTalks() {
    return allTalks().filter(t => t.date === state.date && (state.track === 'all' || t.track === state.track)).sort((a,b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
  }
  function scheduleResults() {
    const rows = filteredTalks();
    if (!rows.length) return `<div class="empty-state">${icon('calendar')}<h3>${L("No sessions on this day", "当天暂无该分会安排")}</h3><button class="button secondary" data-action="clear-filters">${L("Show all tracks", "查看全部日程")}</button></div>`;
    const groups = [];
    rows.forEach(t => { const key = t.start + '|' + t.end; const last = groups[groups.length-1]; if (last?.key === key) last.items.push(t); else groups.push({key,items:[t]}); });
    return `<table class="timetable" aria-label="${dateLabel(state.date)}${L(" schedule", "日程表")}"><thead><tr><th scope="col">${L("Time", "时间")}</th><th scope="col">${L("Program", "会议安排")}</th></tr></thead><tbody>${groups.map(g => g.items.map((t,i) => `<tr class="${t.type === 'activity' ? 'activity-row' : ''}">${i === 0 ? `<th class="time-cell" scope="rowgroup" rowspan="${g.items.length}"><time><strong>${escape(t.start)}</strong><small>${escape(t.end)}</small></time></th>` : ''}<td><button class="timetable-entry" data-action="talk-detail" data-id="${t.id}"><strong class="entry-title">${escape(t.title)}</strong>${t.type !== 'activity' ? `<span class="entry-speaker">${escape(t.speaker)} · ${escape(t.affiliation)}</span>` : ''}<span class="entry-location">${escape(t.venue)}${icon('chevron')}</span></button></td></tr>`).join('')).join('')}</tbody></table>`;
  }


  function recommendationPage() {
    const reports = state.tab === 'reports';
    const kind = reports ? 'talk' : 'person';
    const title = reports ? L("Recommended talks", "报告推荐") : L("People to meet", "学者推荐");
    if (!state.profile) return identityEntryPage(title);
    const profile = profileEditing ? profileDraft : state.profile;
    const value = recommendationInputs[kind] ?? (profile ? activeNeedNote(profile,kind) : '');
    const selected = recommendationSelections[kind] ?? selectedQuickNeeds(profile,kind);
    const description = profile.personId === examplePersonId
      ? (reports ? L('Sample talks matched to Fengxian Su’s research.','结合苏凤贤的研究方向推荐示例报告。')
                 : L('Researchers connected to Fengxian Su’s work.','与苏凤贤研究方向相关的学者。'))
      : L('Recommendations based on your research and interests.','根据你的研究和兴趣推荐。');
    const example = reports ? L("Try “phase-field fracture” or “model validation”", "例如：想了解断裂理论的最新进展，想听计算方法与实验验证相关的报告，为当前课题寻找新的研究思路。") : L("Try “meshfree methods” or “droplet experiments”", "例如：我在做生物力学实验，想与计算力学的研究者互补合作；想与AI4力学的同行交流；想认识与我研究背景相符的导师。");
    const head = `<div class="recommendation-heading"><div class="recommendation-title-row"><h1>${title}</h1></div><div class="recommendation-description-row"><p class="recommendation-description" id="recommendationDescription">${description}</p></div><section class="recommendation-need-card" aria-labelledby="recommendationNeedLabel"><label class="recommendation-need-label" id="recommendationNeedLabel" for="recommendationNeed">${L("Interests", "个性需求")}<span>${L("Optional · Pick any", "选填 · 可多选")}</span></label><div class="recommendation-quick-options" role="group" aria-label="${reports ? L("Talk", "报告") : L("People", "学者")}${L(" preferences", "需求快捷选择")}">${recommendationQuickOptions[kind].map(option => `<button type="button" class="recommendation-quick-choice" data-action="recommendation-quick-need" data-id="${option.id}" aria-pressed="${selected.includes(option.id)}">${icon('check')}<span>${escape(option.label)}</span></button>`).join('')}</div><div class="recommendation-need-form"><textarea id="recommendationNeed" class="recommendation-need-input${reports ? '' : ' recommendation-person-need'}" rows="3" maxlength="500" aria-describedby="recommendationDescription" placeholder="${escape(example).replace(/\n/g,'&#10;')}">${escape(value)}</textarea></div><button type="button" class="button primary recommendation-refresh" data-action="update-recommendation-needs">${icon('refresh')}${L("Update matches", "更新结果")}</button></section></div>`;
    return `${head}${reports ? reportResults() : peopleResults()}`;
  }
  function syncQuickNeedButtons() {
    if (!['people','reports'].includes(state.tab)) return;
    const kind = state.tab === 'reports' ? 'talk' : 'person';
    const selected = recommendationSelections[kind] ?? selectedQuickNeeds(profileEditing ? profileDraft : state.profile,kind);
    $$('[data-action="recommendation-quick-need"]').forEach(button => {
      button.setAttribute('aria-pressed',String(selected.includes(button.dataset.id)));
    });
  }
  function toggleRecommendationQuickNeed(id) {
    if (!['people','reports'].includes(state.tab)) return;
    const kind = state.tab === 'reports' ? 'talk' : 'person';
    const option = recommendationQuickOptions[kind].find(item => item.id === id);
    if (!option) return;
    const selected = recommendationSelections[kind] ?? selectedQuickNeeds(profileEditing ? profileDraft : state.profile,kind);
    recommendationSelections[kind] = selected.includes(id) ? selected.filter(value => value !== id) : [...selected,id];
    persist(); syncQuickNeedButtons();
  }
  function updateRecommendationNeeds() {
    if (!['people','reports'].includes(state.tab)) return;
    const kind = state.tab === 'reports' ? 'talk' : 'person';
    const text = ($('#recommendationNeed')?.value ?? recommendationInputs[kind] ?? '').trim().slice(0,500);
    const key = kind === 'person' ? 'personNeeds' : 'talkNeeds';
    const noteKey = kind === 'person' ? 'personNeedNote' : 'talkNeedNote';
    const quickKey = kind === 'person' ? 'personQuickNeeds' : 'talkQuickNeeds';
    const selected = recommendationSelections[kind] ?? selectedQuickNeeds(profileEditing ? profileDraft : state.profile,kind);
    const setOther = needs => [...needs.filter(id => id !== 'other'),...(text ? ['other'] : [])];
    recommendationInputs[kind] = text;
    if (!state.profile) {
      profileDraft = normalizeDraft({...profileDraft,[key]:setOther(profileDraft[key]),[noteKey]:text,[quickKey]:selected});
      persist();
      return openModal(L("Confirm your profile", "先确认个人资料"),L("<p>Confirm your profile to get recommendations based on your interests.</p>", "<p>确认个人资料后，即可结合这次需求推荐适合的同行与报告。</p>"),`<button class="button primary" data-action="profile-proceed" data-tab="${state.tab}">${L("Complete profile", "完善个人资料")}</button>`);
    }
    state.profile = validProfile({...state.profile,[key]:setOther(state.profile[key]),[noteKey]:text,[quickKey]:selected});
    if (profileEditing) {
      profileDraft = normalizeDraft({...profileDraft,[key]:setOther(profileDraft[key]),[noteKey]:text,[quickKey]:selected});
    } else {
      profileDraft = normalizeDraft(state.profile);
    }
    recommendationInputs[kind] = null;
    recommendationSelections[kind] = null;
    persist(); render();
    toast(L('Matches updated.', '推荐已更新。'));
  }
  function searchPage() {
    return `<div class="search-page-header"><button class="back-home text-link" data-action="nav" data-tab="schedule">${L("← Program", "← 返回首页")}</button><h1>${L("Search", "信息搜索")}</h1></div><label class="search-box">${icon('search')}<span class="visually-hidden">${L("Search people, affiliations, talks and topics", "搜索学者、单位、报告或研究方向")}</span><input id="discoverySearch" aria-label="${L("Search people, affiliations, talks and topics", "搜索学者、单位、报告或研究方向")}" type="search" value="${escape(state.searchQuery)}" placeholder="${L("Names, topics, talks", "姓名、单位、报告或研究方向")}" maxlength="120" autocomplete="off"><button data-action="search-clear" aria-label="${L("Clear search", "清空搜索")}">${icon('close')}</button></label><div class="search-suggestions"><span>${L("Try", "试试")}</span>${[L("Computational mechanics", "计算力学"),L("Fracture", "断裂"),L("USTC", "中国科学技术大学")].map(q => `<button data-action="search-suggestion" data-query="${escape(q)}">${escape(q)}</button>`).join('')}</div><div id="searchResults" aria-live="polite">${searchResults()}</div>`;
  }
  function searchResults() {
    const norm = value => personal.normalize(value).replace(/中科大/g,'中国科学技术大学');
    const terms = norm(state.searchQuery.trim()).split(/\s+/).filter(Boolean);
    if (!terms.length) return `<div class="empty-state">${icon('search')}<h3>${L("Start with a name or a topic", "从一个名字或研究问题开始")}</h3><p>${L("Search people, universities, research topics, talks or tracks.", "可以搜索姓名、单位、研究关键词、报告题目和分会。")}</p></div>`;
    const hits = values => { const text = norm(values.flat().filter(Boolean).join(' ')); return terms.every(q => text.includes(q)); };
    const people = personStore.recommendedPeople().filter(p => hits([personal.searchText(p.id),p.name,p.affiliation,p.role,p.bio,p.customInterests,p.keywords,p.tracks.map(id => trackOf(id)?.name)]));
    const talks = allTalks().filter(t => t.type !== 'activity' && hits([personal.searchText(t.id),t.title,t.speaker,t.affiliation,t.keywords,trackOf(t.track)?.name]));
    const tracks = D.tracks.filter(t => hits([personal.searchText(t.id),t.id,t.name,t.shortName,t.chairs]));
    const count = people.length + talks.length + tracks.length;
    if (!count) return `<div class="empty-state">${icon('search')}<h3>${L("No results", "没有找到相关内容")}</h3><p>${L("Try a name, institution or shorter search term.", "可以试试姓名、单位或更短的研究关键词。")}</p><button class="button secondary" data-action="search-clear">${L("Clear search", "重新搜索")}</button></div>`;
    return `<p class="result-count">${L("Results","搜索结果")} · ${count}</p>${people.length ? `<section class="search-result-group"><h2>${L("People", "学者")} · ${people.length}</h2><div class="people-grid">${people.map(p => `<article class="person-card"><div class="person-header">${avatar(p)}<div><h3><button class="person-name" data-action="person-detail" data-id="${p.id}">${escape(p.name)}</button></h3><p>${escape(p.affiliation)} · ${escape(p.role)}</p></div></div><p>${escape(p.bio)}</p><div class="keywords">${p.keywords.slice(0,3).map(k => `<span>${escape(k)}</span>`).join('')}</div><section class="card-conversation"><h3>${L("Ask about", "交流话题")}</h3><p>${escape(conversationFor(p,"person"))}</p></section><button class="text-link" data-action="person-detail" data-id="${p.id}">${L("View profile", "查看学者资料")}${icon('arrow')}</button></article>`).join('')}</div></section>` : ''}${talks.length ? `<section class="search-result-group"><h2>${L("Talks","报告")} · ${talks.length}</h2><div class="result-list">${talks.map(t => `<article class="result-card"><h3 class="talk-title"><button data-action="talk-detail" data-id="${t.id}">${escape(t.title)}</button></h3><p class="speaker-line">${escape(t.speaker)} · ${escape(t.affiliation)}</p><div class="keywords">${(t.keywords || []).slice(0,3).map(k => `<span>${escape(k)}</span>`).join('')}</div><div class="talk-meta"><span>${dateLabel(t.date)} ${escape(t.start)}</span><span>${escape(trackLabel(t.track))}</span></div><button class="text-link" data-action="talk-detail" data-id="${t.id}">${L("View talk", "查看报告详情")}${icon('arrow')}</button></article>`).join('')}</div></section>` : ''}${tracks.length ? `<section class="search-result-group"><h2>${L("Tracks", "分会")} · ${tracks.length}</h2>${tracks.map(t => `<article class="search-track-card"><h3>${escape(t.id)} ${escape(t.name)}</h3><p>${L("Chairs · ", "分会主席：")}${t.chairs.map(escape).join(en ? ', ' : '、')}</p><button class="text-link" data-action="track-detail" data-id="${t.id}">${L("View track", "查看分会信息")}${icon('arrow')}</button></article>`).join('')}</section>` : ''}`;
  }
  function trackDetail(id) {
    const t = trackOf(id); if (!t) return;
    const talks = allTalks().filter(x => x.track === id && x.type !== 'activity');
    openModal(L("Track details", "分会信息"),`<h2 class="detail-title">${escape(t.name)}</h2><p>${L("Chairs · ", "分会主席：")}${t.chairs.map(escape).join(en ? ', ' : '、')}</p><div class="detail-section"><h3>${L("Related talks", "相关报告")}</h3>${talks.map(x => `<button class="text-link" data-action="talk-detail" data-id="${x.id}">${escape(x.title)}${icon('chevron')}</button>`).join('') || L("<p>No related talks.</p>", "<p>暂无相关报告。</p>")}</div>`,`<button class="button primary" data-action="track-schedule" data-id="${t.id}">${L("View schedule", "查看分会日程")}</button>`);
  }
  function interestTracks(profile) {
    const aliases = {
      D1:['crack','damage','fracture','fatigue','本构','断裂','损伤','疲劳'], D2:['lattice','topology','材料设计','材料力学','拓扑','点阵'],
      D3:['finite element','mesh','computational','cut-cell','有限元','数值计算','计算力学','计算固体','边界元','无网格','等几何'],
      D4:['multiscale','molecular','微纳','多尺度','分子动力学'], C1:['machine learning','surrogate','数智','机器学习','神经网络','物理约束','人工智能','数据驱动'],
      C2:['robot','dynamic','vibration','振动','动力学与控制','非线性动力学','主动控制'], C3:['fluid','combustion','acoustic','流体','流动','流固耦合'],
      C4:['biomech','tissue','生物','细胞','软组织'], A1:['engineering','reliability','工程应用','结构可靠性','工程验证']
    };
    const inferred = Object.entries(aliases).filter(([,words]) => words.some(word => (profile.customInterests + ' ' + profile.bio + ' ' + profile.note).toLowerCase().includes(word))).map(([id]) => id);
    return [...new Set([...profile.topics,...profile.receiptTracks,...(profile.topicChoicesSet ? [] : inferred)])];
  }
  function needEvidence(item, kind, p = state.profile) {
    const options = kind === 'person' ? personNeedOptions : talkNeedOptions;
    const selectedNeeds = profileQuestionsEnabled ? (kind === 'person' ? p.personNeeds : p.talkNeeds) : [];
    const ids = kind === 'person' ? item.tracks : [item.track];
    const background = interestTracks(p);
    const related = ids.some(id => background.includes(id));
    const text = [item.title,item.bio,item.customInterests,...(item.keywords || [])].filter(Boolean).join(' ').toLowerCase();
    const matches = selectedNeeds.filter(id => id !== 'other').map(id => {
      const option = options[id];
      const words = option.words.filter(word => text.includes(word));
      const isCross = kind === 'talk' && id === 'cross' && background.length > 0 && !related;
      const isFrontier = kind === 'talk' && id === 'frontier' && related;
      return {id,label:option.label,words,question:option.question,matched:words.length > 0 || isCross || isFrontier};
    }).filter(match => match.matched);
    const note = recommendationIntent(p,kind).toLowerCase();
    const tokens = [...new Set([...(item.keywords || []),...Object.values(options).flatMap(option => option.words),...note.split(/[，,、。；;！？?！\s]+/)])].filter(word => word.length > 1 && note.includes(word.toLowerCase()) && text.includes(word.toLowerCase()));
    return {matches,tokens,related,background};
  }
  function score(item, kind) {
    const p = state.profile;
    const evidence = needEvidence(item,kind,p);
    const ids = kind === 'person' ? item.tracks : [item.track];
    let value = Math.min(20,ids.reduce((n,id) => n + (evidence.background.includes(id) ? 10 : 0),0));
    const text = [item.title,item.bio,item.customInterests,...(item.keywords || [])].join(' ').toLowerCase();
    const terms = (p.customInterests + '、' + p.note).split(/[，,、。；;\s]+/).filter(term => term.length > 1);
    value += Math.min(12,terms.filter(term => text.includes(term.toLowerCase())).length * 4);
    value += Math.min(48,evidence.matches.length * 20 + evidence.matches.reduce((n,match) => n + Math.min(4,match.words.length),0));
    value += Math.min(36,evidence.tokens.length * 12);
    if (kind === 'talk' && item.type === 'keynote') value += 2;
    return value;
  }
  function rankItems(kind) {
    const data = kind === 'person' ? personStore.recommendedPeople().filter(p => p.id !== state.profile.personId) : allTalks().filter(t => t.type !== 'activity' && (!state.profile.personId || t.speakerId !== state.profile.personId));
    if (state.profile.personId === examplePersonId) return matches.orderItems(data,kind,state.profile);
    return [...data].sort((a,b) => score(b,kind) - score(a,kind) || a.id.localeCompare(b.id));
  }
  function reasonFor(item, kind) {
    const p = state.profile;
    const tip = matches.tip(item, kind, p);
    if (tip) return tip.reason;
    if (en) {
      const subject = (item.keywords || []).slice(0,2).join(' and ') || trackLabel(item.track);
      return item.recommendationRationale || item.reason ||
        (kind==='person' ? 'Compare research methods for '+subject+'.' : 'Explore the approach to '+subject+'.');
    }
    const keywords = (item.keywords || []).slice(0,2).join('、') || '相关研究方法';
    const rationale = item.recommendationRationale || (kind === 'person' ? `其研究涉及${keywords}，可围绕相关问题、建模假设和验证方法开展交流。` : `报告聚焦${keywords}，可关注研究思路与方法的适用范围，以及对您当前课题的借鉴价值。`);
    if (!hasRecommendationContext(p,kind)) return rationale;
    const evidence = needEvidence(item,kind);
    const subject = kind === 'person' ? '其公开研究' : '报告题目与关键词';
    if (evidence.tokens.length) return `您的本次需求提到${evidence.tokens.slice(0,2).join('、')}，${subject}与这些内容相关。${rationale}`;
    if (evidence.matches.length) {
      const match = evidence.matches[0];
      if (match.id === 'cross' && kind === 'talk') return `您希望借鉴其他领域的思路，这场报告可提供跨领域的参考。${rationale}`;
      if (match.id === 'frontier' && kind === 'talk') return `您希望了解本领域进展与待解问题，这场报告与您关注的方向相关。${rationale}`;
      return `您选择了“${match.label}”，${subject}提供了相关的交流切入点。${rationale}`;
    }
    if (evidence.related) {
      const ids = kind === 'person' ? item.tracks : [item.track];
      const shared = ids.filter(id => evidence.background.includes(id)).slice(0,2).map(id => trackOf(id)?.profileLabel || trackLabel(id)).join('、');
      return `${subject}与您的资料中涉及的${shared}方向相关。${rationale}`;
    }
    return `可作为您现有研究方向之外的拓展参考。${rationale}`;
  }
  function conversationFor(item, kind) {
    const tip = matches.tip(item,kind,state.profile);
    if (tip) return tip.conversation;
    if (en) return item.conversation || 'Which assumptions would you test first?';
    if (!state.profile) return item.conversation || '你会优先验证哪些假设？';
    const evidence = needEvidence(item,kind);
    const topic = (item.keywords || [])[0] || (kind === 'talk' ? trackLabel(item.track) : '相关研究');
    const question = item.conversation || evidence.matches[0]?.question || `围绕${topic}，哪些问题值得进一步验证？`;
    return question;
  }
  function recommendationEmail(item, kind) {
    const raw = kind === 'person' ? item.email : item.speakerEmail || item.email || (item.speakerId ? personOf(item.speakerId)?.email : '');
    const email = typeof raw === 'string' ? raw.trim() : '';
    const valid = /^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$/.test(email);
    return `<p class="recommendation-email">${valid ? `<a aria-label="${kind === 'talk' ? L("Speaker email", "报告人邮箱") : L("Email", "邮箱")} · ${escape(email)}" href="mailto:${escape(encodeURI(email).replace(/\?/g,'%3F').replace(/#/g,'%23'))}">${escape(email)}</a>` : `<span>${kind === 'talk' ? L("Email unavailable", "邮箱待补充") : L("No public email", "暂未收录公开邮箱")}</span>`}</p>`;
  }
  function reportResults() {
    const items = rankItems('talk').slice(0,RECOMMENDATION_LIMIT);
    if (!items.length) return emptyResult(L("No talks found", "暂无报告推荐"),L("Try a different goal.", "可以调整听会目标后再查看。"));
    return `<p class="result-count">${items.length} ${L("talks", "场报告")}</p><div class="result-list">${items.map(t => `<article class="result-card recommendation-card">
      <h2 class="talk-title"><button data-action="talk-detail" data-id="${t.id}">${escape(t.title)}</button></h2>
      <div class="recommendation-speaker-line"><strong>${t.speakerId ? `<button type="button" class="report-person-name" data-action="person-detail" data-id="${escape(t.speakerId)}">${escape(t.speaker)}</button>` : escape(t.speaker)}</strong>${personTagsMarkup(personOf(t.speakerId))}</div>
      <div class="recommendation-contact-line"><p class="recommendation-affiliation">${escape(t.affiliation)}</p>${recommendationEmail(t,'talk')}</div>
      <div class="talk-meta"><span>${dateLabel(t.date)} ${escape(t.start)}—${escape(t.end)}</span><span>${escape(t.venue)}</span></div>
      <section class="recommendation-reason"><h3>${L("Why this match", "推荐理由")}</h3><p>${escape(reasonFor(t,'talk'))}</p></section>
      <section class="card-conversation"><h3>${L("Ask about", "交流话题")}</h3><p>${escape(conversationFor(t,'talk'))}</p></section>
      <div class="card-footer"><button class="text-link" data-action="talk-detail" data-id="${t.id}">${L("Talk details", "报告详情")}${icon('chevron')}</button></div>
    </article>`).join('')}</div>`;
  }
  function peopleResults() {
    const items = rankItems('person').slice(0,RECOMMENDATION_LIMIT);
    if (!items.length) return emptyResult(L("No matches yet", "暂无学者推荐"),L("Add a topic to find people.", "可以补充当前交流需求后再查看。"));
    return `<p class="result-count">${items.length} ${L("researchers", "位学者")}</p><div class="people-grid">${items.map(p => `<article class="person-card recommendation-card">
      <div class="recommendation-person-header"><div class="recommendation-person-line"><h2><button class="person-name" data-action="person-detail" data-id="${p.id}">${escape(p.name)}</button></h2><span class="recommendation-role">${escape(p.role)}</span>${personTagsMarkup(p)}</div><div class="recommendation-contact-line"><p class="recommendation-affiliation">${escape(p.affiliation)}</p>${recommendationEmail(p,'person')}</div></div>
      <section class="recommendation-reason"><h3>${L("Why this match", "推荐理由")}</h3><p>${escape(reasonFor(p,'person'))}</p></section>
      <section class="card-conversation"><h3>${L("Ask about", "交流话题")}</h3><p>${escape(conversationFor(p,'person'))}</p></section>
      <div class="card-footer"><button class="text-link" data-action="person-detail" data-id="${p.id}">${L("Researcher profile", "学者资料")}${icon('chevron')}</button></div>
    </article>`).join('')}</div>`;
  }

  function emptyResult(title,text) { return `<div class="empty-state">${icon('spark')}<h3>${title}</h3><p>${text}</p></div>`; }

  function receiptMarkup(p) {
    return personTagsMarkup(p,'profile-interest-tags');
  }
  function personTagsMarkup(person, className = 'keywords recommendation-tags') {
    const tags = personStore.tags(person);
    return tags.length ? `<div class="${className} person-tags" aria-label="${L("Research areas", "人物标签")}">${tags.map(tag => `<span data-tag-id="${escape(tag.id)}">${escape(tag.label)}</span>`).join('')}</div>` : '';
  }
  function profileSummary(p) {
    return p.bio.trim() || L("No biography available.", "暂无已收录的个人主页资料。");
  }
  function publicationVenue(paper) {
    return [paper.venue,[paper.volume + (paper.issue ? `(${paper.issue})` : ''),paper.articleNumber].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  }
  function displayedProfilePapers(p = profileDraft) {
    // The display list belongs to this person. An explicitly empty list stays empty.
    return normalizePublicationRecords({publicationRecords:p.publicationList ?? p.publicationRecords});
  }
  function currentResearchDirections(p = profileDraft) {
    return p.researchManual ? p.customInterests : deriveResearchDirections(p.bio,(p.publicationList ?? p.publicationRecords).filter(paper => !paper.isIllustrative),personOf(p.personId));
  }
  function resetProfileSectionEditors() {
    profilePapersEditing = false; profilePapersBeforeEdit = null;
    profileResearchEditing = false; profileResearchBeforeEdit = null;
  }
  function profilePublicationsSection(p = profileDraft, {editable = true, prefix = 'profile', expanded = profilePapersExpanded} = {}) {
    const papers = displayedProfilePapers(p), editing = editable && profilePapersEditing;
    const visible = expanded || editing ? papers : papers.slice(0,1);
    const titleId = prefix + 'PublicationsTitle', listId = prefix + 'PaperList';
    const action = editable ? 'profile' : 'scholar';
    return `<section class="profile-public-summary profile-extra-section profile-publications-section" aria-labelledby="${titleId}">
      <div class="profile-public-heading"><h2 id="${titleId}">${p.personId===examplePersonId ? L("Research outputs","论文与成果") : L("Publications", "论文发表")}<span class="output-count"> · ${papers.length}</span></h2>${editable ? `<div class="profile-public-actions">${editing ? L("<button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-papers-cancel\">Cancel</button><button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-papers-done\">Done</button>", "<button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-papers-cancel\">取消</button><button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-papers-done\">完成</button>") : `<button type="button" class="profile-public-edit text-link" data-action="profile-papers-edit">${icon('edit')}${L("Edit", "修改")}</button>`}</div>` : ''}</div>
      <div class="profile-paper-list" id="${listId}">${visible.length ? `<table class="profile-paper-table" aria-labelledby="${titleId}"><thead><tr><th scope="col">${L("Title", "论文")}</th><th scope="col">${L("Year", "年份")}</th></tr></thead><tbody>${visible.map((paper,index) => `<tr class="profile-paper-item"><td><button type="button" class="profile-paper-title" data-action="${action}-paper-detail" data-id="${escape(p.personId)}" data-index="${index}">${escape(paper.title)}</button><p class="profile-paper-authors">${escape(paper.authors || L("Authors unavailable", "作者信息待补充"))}</p><p class="profile-paper-venue">${escape(publicationVenue(paper) || L("Venue unavailable", "期刊信息待补充"))}</p></td><td class="profile-paper-year">${escape(paper.year || paper.date.slice(0,4) || '—')}${editing ? `<button type="button" class="profile-paper-delete" data-action="profile-paper-delete" data-index="${index}" aria-label="${L("Remove work · ", "删除论文：")}${escape(paper.title)}">${L("Remove", "删除")}</button>` : ''}</td></tr>`).join('')}</tbody></table>` : `<p class="profile-paper-empty">${editable ? L("Select Edit to add your work.", "暂无论文，可点击修改添加。") : L("No publications listed.", "暂无已收录的论文。")}</p>`}
      ${!editing && papers.length > 1 ? `<button type="button" class="profile-papers-toggle" data-action="${action}-papers-toggle" data-id="${escape(p.personId)}" aria-expanded="${expanded}" aria-controls="${listId}">${expanded ? L("Show less", "收起") : `${L("Show", "展开其余")} ${papers.length - 1} ${L("more", "篇")}`}${icon('down')}</button>` : ''}</div>
      ${editing ? L("<button type=\"button\" class=\"profile-paper-add\" data-action=\"profile-paper-add\">+ Add publication</button>", "<button type=\"button\" class=\"profile-paper-add\" data-action=\"profile-paper-add\">＋ 添加论文</button>") : ''}
    </section>`;
  }
  function profileResearchSection(p = profileDraft, {editable = true, prefix = 'profile'} = {}) {
    const value = currentResearchDirections(p), editing = editable && profileResearchEditing, titleId = prefix + 'ResearchDirectionsTitle';
    return `<section class="profile-public-summary profile-extra-section profile-research-section"><div class="profile-public-heading"><h2 id="${titleId}">${L("Research interests", "研究方向")}</h2>${editable ? `<div class="profile-public-actions">${editing ? L("<button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-research-cancel\">Cancel</button><button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-research-done\">Done</button>", "<button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-research-cancel\">取消</button><button type=\"button\" class=\"profile-public-edit text-link\" data-action=\"profile-research-done\">完成</button>") : `<button type="button" class="profile-public-edit text-link" data-action="profile-research-edit">${icon('edit')}${L("Edit", "修改")}</button>`}</div>` : ''}</div>${editing ? `<textarea id="profileResearchDirections" class="profile-public-editor profile-extra-editor" aria-labelledby="${titleId}" maxlength="500" placeholder="${L("Separate research topics with commas", "填写研究方向，用顿号隔开")}">${escape(value)}</textarea>` : `<div class="profile-public-copy profile-extra-copy${value ? '' : ' profile-extra-empty'}" tabindex="0" role="region" aria-labelledby="${titleId}">${escape(value || L("Add a bio or publications to suggest topics.", "现有资料不足，暂未归纳出研究方向。"))}</div>`}</section>`;
  }
  function profileBioSection(p, {editable = true, prefix = 'profile'} = {}) {
    const editing = editable && profileBioEditing, titleId = prefix + 'PublicTitle';
    return `<section class="profile-public-summary profile-bio-section"><div class="profile-public-heading"><h2 id="${titleId}">${L("About", "公开资料")}</h2>${editable ? `<div class="profile-public-actions">${editing ? L("<button class=\"profile-public-edit text-link\" data-action=\"profile-bio-cancel\">Cancel</button><button class=\"profile-public-edit text-link\" data-action=\"profile-bio-done\">Done</button>", "<button class=\"profile-public-edit text-link\" data-action=\"profile-bio-cancel\">取消</button><button class=\"profile-public-edit text-link\" data-action=\"profile-bio-done\">完成</button>") : `<button class="profile-public-edit text-link" data-action="profile-bio-edit">${icon('edit')}${L("Edit", "修改")}</button>`}</div>` : ''}</div>${editing ? `<textarea id="profileBio" class="profile-public-editor" aria-labelledby="${titleId}" maxlength="4000" placeholder="${L("Describe your research and background", "填写研究方向与学术背景")}">${escape(p.bio)}</textarea>` : `<div class="profile-public-copy" tabindex="0" role="region" aria-labelledby="${titleId}">${escape(profileSummary(p))}</div>`}</section>`;
  }
  function profileInformation(p, options = {}) {
    return `<div class="profile-brief-card" aria-label="${L("Profile details", "基础信息")}"><div class="profile-basic-line"><h2>${escape(p.name)}</h2><span class="profile-role">${escape(p.role)}</span></div><div class="profile-contact-line"><span>${escape(p.affiliation)}</span>${p.email ? `<span class="profile-email">${escape(p.email)}</span>` : ''}</div>${receiptMarkup(p)}</div>${profileBioSection(p,options)}${profilePublicationsSection(p,options)}${profileResearchSection(p,options)}`;
  }
  function addProfilePaperForm() {
    if (!profilePapersEditing || state.tab !== 'profile' || profileStep !== 2) return;
    if (displayedProfilePapers().length >= 200) return toast(L("You can save up to 200 works.", "最多可保存200篇论文。"));
    openModal(L("Add publication", "添加论文"),`<form id="publicationForm" class="publication-form" novalidate><label class="field"><span class="field-label">${L("Title", "论文标题")} <em>*</em></span><textarea id="publicationTitle" rows="2" maxlength="1000" required autofocus placeholder="${L("Enter the title", "请输入论文标题")}"></textarea></label><label class="field"><span class="field-label">${L("Authors", "作者")}</span><input id="publicationAuthors" maxlength="3000" placeholder="${L("e.g. F. Su, X. Wang", "例如：H Yu, HA Wu")}"></label><div class="publication-form-row"><label class="field"><span class="field-label">${L("Date", "发表时间")}</span><input id="publicationDate" maxlength="40" placeholder="${L("e.g. 2026 or 2026-09-05", "例如：2026 或 2026/9/5")}"></label><label class="field"><span class="field-label">${L("Journal or conference", "期刊 / 会议")}</span><input id="publicationVenue" maxlength="600" placeholder="${L("Enter the journal or conference", "请输入期刊或会议名称")}"></label></div><label class="field"><span class="field-label">${L("Abstract", "摘要")}</span><textarea id="publicationAbstract" rows="4" maxlength="8000" placeholder="${L("Enter the abstract", "填写论文摘要")}"></textarea></label><div id="publicationError" class="error-text" role="alert"></div></form>`,L("<button type=\"button\" class=\"button secondary\" data-action=\"close\">Cancel</button><button type=\"submit\" form=\"publicationForm\" class=\"button primary\">Add</button>", "<button type=\"button\" class=\"button secondary\" data-action=\"close\">取消</button><button type=\"submit\" form=\"publicationForm\" class=\"button primary\">添加</button>"));
  }
  function saveNewProfilePaper() {
    if (!profilePapersEditing || state.tab !== 'profile' || !$('#publicationForm')) return;
    const title = $('#publicationTitle').value.trim(), papers = displayedProfilePapers();
    const invalid = message => { $('#publicationError').textContent = message; $('#publicationTitle').focus(); };
    if (!title) return invalid(L("Enter a title.", "请填写论文标题。"));
    if (papers.some(paper => paper.title.normalize('NFKC').toLowerCase() === title.normalize('NFKC').toLowerCase())) return invalid(L("This title is already listed.", "列表中已存在这篇论文。"));
    if (papers.length >= 200) return invalid(L("You can save up to 200 works.", "最多可保存200篇论文。"));
    const date = $('#publicationDate').value.trim();
    const added = normalizePublicationRecords({publicationRecords:[{title,authors:$('#publicationAuthors').value,date,year:date.match(/\b\d{4}\b/)?.[0] || '',venue:$('#publicationVenue').value,abstract:$('#publicationAbstract').value,abstractLabel:L("Abstract", "摘要"),isIllustrative:false}]})[0];
    profileDraft.publicationList = [...papers,added]; profileDraft.customInterests = currentResearchDirections();
    persist(); closeModal(); render();
    const button = $(`[data-action="profile-paper-detail"][data-index="${papers.length}"]`);
    button?.focus({preventScroll:true}); button?.scrollIntoView({block:'center',behavior:'instant'});
  }
  function profilePaperDetail(index) {
    if (state.tab !== 'profile' || profileStep !== 2 || !/^\d+$/.test(String(index))) return;
    const paper = displayedProfilePapers()[Number(index)]; if (!paper) return;
    openModal(L("Publication details", "论文详情"),paperDetailBody(paper),L("<button type=\"button\" class=\"button primary\" data-action=\"close\">Close</button>", "<button type=\"button\" class=\"button primary\" data-action=\"close\">关闭详情</button>"));
  }
  function paperDetailBody(paper) {
    const when = [paper.date || paper.year,paper.dateLabel].filter(Boolean).join(' · ');
    return `<h2 class="detail-title">${escape(paper.title)}</h2><dl class="paper-detail-meta">
      ${when ? `<dt>${L('Date / status','时间与状态')}</dt><dd>${escape(when)}</dd>` : ''}
      <dt>${L('Venue','期刊或会议')}</dt><dd>${escape(publicationVenue(paper) || '—')}</dd>
      <dt>${L('Authors','作者')}</dt><dd>${escape(paper.authors || '—')}</dd>
      ${paper.doi ? `<dt>DOI</dt><dd>${escape(paper.doi)}</dd>` : ''}
    </dl><section class="paper-detail-abstract"><h3>${escape(paper.abstractLabel || L('Abstract','摘要'))}</h3><p>${escape(paper.abstract || L('No abstract available.','尚未收录摘要。'))}</p></section>`;
  }
  function identityEntryPage(title = L("Profile", "个人资料")) {
    profileEditing = true; profileStep = 1;
    const p = profileDraft;
    return `<div class="profile-simple-heading"><h1>${escape(title)}</h1>${identitySwitchBackup ? L("<button type=\"button\" class=\"profile-switch-button\" data-action=\"profile-switch-cancel\">Cancel</button>", "<button type=\"button\" class=\"profile-switch-button\" data-action=\"profile-switch-cancel\">取消切换</button>") : ''}</div><section class="profile-identity-form"><label class="field"><span class="field-label">${L("Name", "姓名")}</span><input id="identityName" value="${escape(p.name)}" placeholder="${L("Full name", "请输入姓名")}" maxlength="40" autocomplete="name" required></label><label class="field"><span class="field-label">${L("Affiliation", "单位")}</span><input id="identityAffiliation" value="${escape(p.affiliation)}" placeholder="${L("Choose or enter an affiliation", "请输入或选择单位")}" maxlength="100" autocomplete="organization" list="identityUnits" required></label><datalist id="identityUnits">${identityUnitOptions()}</datalist><div id="identityCandidates"></div><div id="profileError" class="error-text" role="alert"></div><button class="button primary wide" data-action="profile-next">${L("Confirm", "确认")}</button></section>`;
  }
  function profilePage() {
    if (state.profile && !profileEditing) {
      profileDraft = normalizeDraft(state.profile); profileStep = 2; profileEditing = true;
    }
    if (!state.profile || profileStep === 1) return identityEntryPage();
    const p = profileDraft;
    const heading = `<div class="profile-simple-heading"><h1>${L("Profile", "个人资料")}</h1>${identitySwitchBackup ? L("<button type=\"button\" class=\"profile-switch-button\" data-action=\"profile-switch-cancel\">Cancel</button>", "<button type=\"button\" class=\"profile-switch-button\" data-action=\"profile-switch-cancel\">取消切换</button>") : state.profile && profileStep === 2 ? `<button type="button" class="profile-switch-button" data-action="profile-switch">${icon('refresh')}${L("Switch profile", "切换人物")}</button>` : ''}</div>`;
    return `${heading}<section class="profile-details-form">
      ${profileInformation(p)}
      <div id="profileError" class="error-text" role="alert"></div><button class="button primary wide" data-action="profile-save">${L("Save profile", "确认资料")}</button>
      <p class="profile-update-hint">${L("Saving updates your people and talk recommendations on this device.", "修改个人资料后，会自动更新推荐学者与报告。")}</p>
    </section>`;
  }
  function nameCandidates() {
    const name = profileDraft.name.trim();
    return name ? identityPool().filter(p => p.name === name) : [];
  }
  function identityUnitOptions() {
    return [...new Set(nameCandidates().map(p => p.affiliation))].map(unit => `<option value="${escape(unit)}"></option>`).join('');
  }
  function showIdentityCandidates(candidates) {
    const node = $('#identityCandidates');
    if (!node) return;
    node.innerHTML = `<div class="identity-suggestions">${candidates.map(p => `<button class="identity-option" data-action="profile-candidate" data-id="${p.id}"><span><strong>${escape(p.affiliation)}</strong><span>${escape(p.name)} · ${escape(p.role)}</span></span>${icon('chevron')}</button>`).join('')}</div>`;
  }
  function profileError(message, id) {
    const error = $('#profileError'); if (error) error.textContent = message;
    const field = id ? $('#' + id) : error;
    field?.scrollIntoView({block:'center',behavior:'smooth'});
    if (id) field?.focus({preventScroll:true});
  }
  function profileNext() {
    profileDraft.name = profileDraft.name.trim(); profileDraft.affiliation = profileDraft.affiliation.trim();
    if (!profileDraft.name) return profileError(L("Enter a name.", "请填写姓名。"),'identityName');
    const sameName = nameCandidates();
    if (!profileDraft.affiliation) {
      if (sameName.length) showIdentityCandidates(sameName);
      return profileError(L("Enter or select an affiliation.", "请填写或选择单位。"),'identityAffiliation');
    }
    const signature = profileDraft.name + '|' + profileDraft.affiliation;
    if (resolvedIdentity === signature) return completeIdentityConfirmation();
    const candidates = sameName.filter(p => normalizeUnit(p.affiliation) === normalizeUnit(profileDraft.affiliation) || normalizeUnit(p.affiliation).includes(normalizeUnit(profileDraft.affiliation)));
    if (candidates.length === 1) return useProfileIdentity(candidates[0].id);
    if (candidates.length > 1) { showIdentityCandidates(candidates); return profileError(L("Choose the matching affiliation.", "请选择对应的单位。")); }
    profileDraft = normalizeDraft({...profileDraft,personId:'',receiptTracks:[],receiptSource:''});
    resolvedIdentity = signature; profileNotice = ''; completeIdentityConfirmation();
  }
  function useProfileIdentity(id) {
    const p = personOf(id); if (!p) return;
    const previous = profileDraft.personId === p.id && resolvedIdentity === p.name + '|' + p.affiliation ? profileDraft : {personNeeds:profileDraft.personNeeds,personNeedNote:profileDraft.personNeedNote,talkNeeds:profileDraft.talkNeeds,talkNeedNote:profileDraft.talkNeedNote,personQuickNeeds:profileDraft.personQuickNeeds,talkQuickNeeds:profileDraft.talkQuickNeeds};
    const topics = previous.topicChoicesSet || previous.topics?.length ? previous.topics : p.tracks;
    profileDraft = normalizeDraft({...previous,name:p.name,affiliation:p.affiliation,personId:p.id,role:p.role,bio:typeof previous.bio === 'string' ? previous.bio : p.bio,topics,receiptTracks:p.receiptTracks || [],receiptSource:p.receiptSource || ''});
    resolvedIdentity = p.name + '|' + p.affiliation;
    profileCandidates = null; identityManual = false; profileNotice = ''; completeIdentityConfirmation();
  }
  function completeIdentityConfirmation() {
    const profile = validProfile({...profileDraft,ready:true});
    if (!profile) return profileError(L("Enter a name and affiliation.", "请填写姓名和单位。"));
    state.profile = commitPublicProfile(profile); profileDraft = normalizeDraft(state.profile);
    profileEditing = true; profileStep = 2;
    resolvedIdentity = profile.name + '|' + profile.affiliation;
    pendingTab = null; identitySwitchBackup = null;
    recommendationInputs.person = null; recommendationInputs.talk = null;
    recommendationSelections.person = null; recommendationSelections.talk = null;
    profilePapersExpanded = false; resetProfileSectionEditors();
    profileCandidates = null; profileBioEditing = false; profileBioBeforeEdit = '';
    persist(); navigate('profile');
  }
  function switchProfileIdentity() {
    if (!state.profile || identitySwitchBackup) return;
    identitySwitchBackup = normalizeIdentitySwitchBackup({profile:state.profile,draft:profileEditing ? profileDraft : state.profile,recommendationInputs,recommendationSelections});
    state.profile = null;
    profileDraft = normalizeDraft({}); profileEditing = true; profileStep = 1;
    resolvedIdentity = ''; pendingTab = null; identityManual = false;
    profileCandidates = null; profileNotice = ''; profileBioEditing = false; profileBioBeforeEdit = '';
    profilePapersExpanded = false; resetProfileSectionEditors();
    recommendationInputs.person = null; recommendationInputs.talk = null;
    recommendationSelections.person = null; recommendationSelections.talk = null;
    persist(); navigate('profile'); $('#identityName')?.focus({preventScroll:true});
  }
  function cancelIdentitySwitch() {
    if (!identitySwitchBackup) return;
    const previous = identitySwitchBackup;
    state.profile = validProfile(previous.profile); profileDraft = normalizeDraft(previous.draft);
    profileEditing = true; profileStep = 2;
    resolvedIdentity = profileDraft.name + '|' + profileDraft.affiliation;
    pendingTab = null; identityManual = false; profileCandidates = null; profileNotice = '';
    profileBioEditing = false; profileBioBeforeEdit = '';
    profilePapersExpanded = false; resetProfileSectionEditors();
    Object.assign(recommendationInputs,normalizeRecommendationInputs(previous.recommendationInputs));
    Object.assign(recommendationSelections,normalizeRecommendationSelections(previous.recommendationSelections));
    identitySwitchBackup = null;
    persist(); navigate('profile');
  }
  function saveProfile() {
    const profile = validProfile({...profileDraft,ready:true});
    if (!profile) {
      if (!profileDraft.name.trim() || !profileDraft.affiliation.trim()) { profileStep = 1; render(); return profileError(L("Enter a name and affiliation first.", "请先填写姓名和单位。")); }
      return profileError(L("Check the name and affiliation.", "请先核对姓名和单位。"));
    }
    state.profile = commitPublicProfile(profile); profileDraft = normalizeDraft(state.profile); profileEditing = false; profileNotice = ''; profileBioEditing = false;
    profilePapersExpanded = false; resetProfileSectionEditors();
    identitySwitchBackup = null;
    pendingTab = null; persist(); navigate('profile'); toast(hasBackground(profile) ? L("Profile saved. Matches updated.", "资料已保存，学者与报告推荐已自动更新。") : L("Profile saved. You can edit it at any time.", "资料已保存，可随时编辑研究背景。"));
  }

  function editProfile() {
    pendingTab = ['people','reports'].includes(state.tab) ? state.tab : null;
    if (!profileEditing) {
      profileDraft = normalizeDraft(state.profile || {});
      resolvedIdentity = state.profile ? profileDraft.name + '|' + profileDraft.affiliation : '';
    }
    profileStep = profileDraft.name.trim() && profileDraft.affiliation.trim() ? 2 : 1;
    profileEditing = true; profileCandidates = null; profileNotice = ''; profileBioEditing = false; persist(); navigate('profile');
  }
  function captureProfileField(target) {
    const identityEntry = profileStep === 1 && !state.profile && ['profile','people','reports'].includes(state.tab);
    if (!profileEditing || (state.tab !== 'profile' && !identityEntry)) return;
    const fields = {identityName:'name',identityAffiliation:'affiliation',profileBio:'bio',profileResearchDirections:'customInterests',personNeedNote:'personNeedNote',talkNeedNote:'talkNeedNote'};
    const key = fields[target.id]; if (!key || (['name','affiliation'].includes(key) && profileStep !== 1)) return;
    const previousValue = profileDraft[key];
    profileDraft[key] = key === 'customInterests' ? target.value.slice(0,500) : target.value;
    if (key === 'customInterests') profileDraft.researchManual = true;
    if (key === 'bio') profileDraft.customInterests = currentResearchDirections();
    if (['name','affiliation'].includes(key) && previousValue !== target.value) {
      if (resolvedIdentity || profileDraft.personId) { profileDraft = normalizeDraft({name:profileDraft.name,affiliation:profileDraft.affiliation}); resolvedIdentity = ''; }
      profileCandidates = null;
      const candidateNode = $('#identityCandidates'); if (candidateNode) candidateNode.innerHTML = '';
      if (key === 'name') {
        const candidates = nameCandidates();
        const previousUnits = identityPool().filter(p => p.name === previousValue.trim()).map(p => p.affiliation);
        if (candidates.length === 1) profileDraft.affiliation = candidates[0].affiliation;
        else if (previousUnits.includes(profileDraft.affiliation) || (candidates.length && !candidates.some(p => p.affiliation === profileDraft.affiliation))) profileDraft.affiliation = '';
        const affiliation = $('#identityAffiliation'); if (affiliation) affiliation.value = profileDraft.affiliation;
        const options = $('#identityUnits'); if (options) options.innerHTML = identityUnitOptions();
      }
    }
    const error = $('#profileError'); if (error) error.textContent = '';
    persist();
  }
  const modalBody = () => $('#modalContent .modal-body');
  function openModal(title,body,foot = '', className = '') {
    const dialog = $('#appModal');
    if (!dialog.open) modalTrigger = document.activeElement;
    dialog.className = `modal ${className}`;
    $('#modalContent').innerHTML = `<div class="modal-header"><h2 id="modalTitle">${title}</h2><button class="close-button" data-action="close" aria-label="${L("Close dialog", "关闭弹窗")}">${icon('close')}</button></div><div class="modal-body">${body}</div>${foot ? `<div class="modal-footer">${foot}</div>` : ''}`;
    if (!dialog.open) dialog.showModal();
    modalBody().scrollTop = 0;
    const focus = $('[autofocus]',dialog) || $('.close-button',dialog);
    focus?.focus({preventScroll:true});
  }
  function closeModal(force = false) {
    if (scholarPaperOpen && !force) return personDetail(viewedPersonId,true);
    scholarPaperOpen = false; viewedPersonId = '';
    $('#appModal').close(); if (modalTrigger?.isConnected) modalTrigger.focus({preventScroll:true});
  }
  function talkDetail(id) {
    const t = talkOf(id); if (!t) return;
    const track = trackOf(t.track);
    openModal(L("Session details", "报告与场次详情"), `<div class="talk-eyebrow">${tag(types[t.type] || L("Session", "场次"),'teal')}</div><h2 class="detail-title">${escape(t.title)}</h2><div class="detail-meta"><span>${icon('calendar')}${dateLabel(t.date)} ${escape(t.start)}—${escape(t.end)}</span><span>${icon('pin')}${escape(t.venue)}</span></div>${t.speaker ? `<div class="detail-section"><h3>${t.type === 'activity' ? L("Event", "会务安排") : L("Speaker", "报告人")}</h3><p>${escape(t.speaker)} <span class="muted">${escape(t.affiliation)}</span></p></div>` : ''}${t.type === 'activity' && t.abstract ? `<div class="detail-section"><h3>${L("Description", "场次说明")}</h3><p>${escape(t.abstract)}</p></div>` : ''}${t.keywords?.length ? `<div class="keywords">${t.keywords.map(k => `<span>${escape(k)}</span>`).join('')}</div>` : ''}${track ? `<div class="detail-section"><h3>${L("Track", "所属分会")}</h3><p>${escape(track.id)} ${escape(track.name)}</p><p>${L("Chairs · ", "分会主席：")}${(track.chairs || []).map(escape).join(en ? ', ' : '、')}</p></div>` : ''}${state.profile && t.type !== 'activity' ? `<div class="reason-box"><strong>${icon('spark')}${L("How it fits your work", "与你的兴趣关联")}</strong><p>${escape(reasonFor(t,'talk'))}</p></div>` : ''}<button class="text-link" data-action="correction" data-id="${t.id}" data-kind="talk">${L("Suggest a correction", "报告信息有误？")}</button>`, L("<button class=\"button primary\" data-action=\"close\">Close</button>", "<button class=\"button primary\" data-action=\"close\">关闭详情</button>"));
  }
  function personDetail(id, resume = false) {
    const p = personOf(id); if (!p) return;
    if (!resume || viewedPersonId !== id) { viewedPersonPapersExpanded = false; scholarProfileScroll = 0; }
    viewedPersonId = id; scholarPaperOpen = false;
    const profile = normalizeDraft({...p,personId:p.id,topics:p.tracks});
    openModal(L("Researcher profile", "学者资料"),`<section class="profile-details-form scholar-profile" data-person-id="${escape(id)}">${profileInformation(profile,{editable:false,prefix:'scholar',expanded:viewedPersonPapersExpanded})}</section>`,L("<button type=\"button\" class=\"button secondary\" data-action=\"close\">Close</button>", "<button type=\"button\" class=\"button secondary\" data-action=\"close\">关闭资料</button>"),'scholar-profile-modal');
    if (resume) modalBody().scrollTop = scholarProfileScroll;
  }
  function scholarPaperDetail(id,index) {
    if (id !== viewedPersonId || !/^\d+$/.test(String(index))) return;
    const person = personOf(id); if (!person) return;
    const profile = normalizeDraft({...person,personId:id,topics:person.tracks});
    const paper = displayedProfilePapers(profile)[Number(index)]; if (!paper) return;
    scholarProfileScroll = modalBody().scrollTop;
    openModal(L("Publication details", "论文详情"),paperDetailBody(paper),L("<button type=\"button\" class=\"button secondary\" data-action=\"scholar-return\">Back to profile</button>", "<button type=\"button\" class=\"button secondary\" data-action=\"scholar-return\">返回学者资料</button>"));
    scholarPaperOpen = true;
  }

  function correction(id,kind) {
    const person = kind === 'person' ? personOf(id) : state.profile;
    const subject = kind === 'talk' ? talkOf(id)?.title : person ? `${person.name} · ${person.affiliation}` : L("Profile", "个人资料");
    openModal(L("Suggest a correction", "资料纠错"), `<p class="muted">${L("About", "更正对象")}</p><h3>${escape(subject || L("Conference details", "会议资料"))}</h3><label class="field"><span class="field-label">${L("Correction", "需要更正的内容")} <em>*</em></span><textarea id="correctionText" rows="4" maxlength="1000" placeholder="${L("Describe the issue and your correction.", "请说明哪里有误，以及你认为正确的内容。")}" autofocus></textarea></label><div id="correctionError" class="error-text" role="alert"></div><div class="notice">${icon('info')}<span>${L("Your note stays on this device.", "记录仅保存在此设备。")}</span></div>`, `<button class="button secondary" data-action="close">${L("Cancel", "取消")}</button><button class="button primary" data-action="save-correction" data-subject="${escape(subject || L("Conference details", "会议资料"))}" data-subject-id="${escape(id)}" data-subject-kind="${escape(kind || 'profile')}">${L("Save note", "保存记录")}</button>`);
  }


  listen(document,'submit',e => {
    if (e.target.id === 'publicationForm') { e.preventDefault(); saveNewProfilePaper(); }
  });
  listen(document,'input',e => {
    captureProfileField(e.target);
    if (e.target.id === 'recommendationNeed' && ['people','reports'].includes(state.tab)) { recommendationInputs[state.tab === 'reports' ? 'talk' : 'person'] = e.target.value.slice(0,500); persist(); syncQuickNeedButtons(); }
    if (e.target.id === 'discoverySearch') { state.searchQuery = e.target.value.slice(0,120); $('#searchResults').innerHTML = searchResults(); }
  });
  listen(document,'change',e => {
    captureProfileField(e.target);
    if (e.target.id === 'scheduleTrack') { state.track = e.target.value; render(); }
  });
  listen(document,'keydown',e => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && ['profile','people','reports'].includes(state.tab) && profileEditing && profileStep === 1 && ['identityName','identityAffiliation'].includes(e.target.id)) { e.preventDefault(); profileNext(); }
    if (e.key === 'Enter' && !e.isComposing && !e.shiftKey && e.target.id === 'recommendationNeed') { e.preventDefault(); updateRecommendationNeeds(); }
  });
  listen(document,'click',e => {
    const b = e.target.closest('[data-action]'); if (!b || b.disabled) return;
    const {action,id,tab} = b.dataset;
    if (action === 'nav') return navigate(tab);
    if (action === 'date') { state.date = b.dataset.date; render(); return; }
    if (action === 'clear-filters') { state.track = 'all'; render(); return; }
    if (action === 'talk-detail') return talkDetail(id);
    if (action === 'person-detail') return personDetail(id);
    if (action === 'scholar-paper-detail') return scholarPaperDetail(id,b.dataset.index);
    if (action === 'scholar-return') return personDetail(viewedPersonId,true);
    if (action === 'scholar-papers-toggle' && id === viewedPersonId) {
      scholarProfileScroll = modalBody().scrollTop;
      viewedPersonPapersExpanded = !viewedPersonPapersExpanded;
      personDetail(id,true); return;
    }
    if (action === 'track-detail') return trackDetail(id);
    if (action === 'track-schedule') { state.track = id; state.date = allTalks().find(t => t.track === id)?.date || '2026-10-17'; return navigate('schedule'); }
    if (action === 'search-clear' || action === 'search-suggestion') { state.searchQuery = action === 'search-clear' ? '' : b.dataset.query; $('#discoverySearch').value = state.searchQuery; $('#searchResults').innerHTML = searchResults(); $('#discoverySearch').focus(); return; }
    if (action === 'close') return closeModal();
    if (action === 'conference-info') return conferenceInfo();
    if (action === 'profile-proceed') {
      pendingTab = null;
      profileEditing = true; profileNotice = L("Confirm your name and affiliation first.", "先确认姓名与单位，补充资料可以稍后再做。");
      persist(); navigate('profile'); return;
    }
    if (action === 'update-recommendation-needs') return updateRecommendationNeeds();
    if (action === 'recommendation-quick-need') return toggleRecommendationQuickNeed(id);
    if (action === 'profile-edit') return editProfile();
    if (action === 'profile-switch') return switchProfileIdentity();
    if (action === 'profile-switch-cancel') return cancelIdentitySwitch();
    if (action === 'profile-next') return profileNext();
    if (action === 'profile-candidate') return useProfileIdentity(id);
    if (action === 'profile-save' || action === 'profile-quick-confirm') return saveProfile();
    if (action === 'profile-paper-detail') return profilePaperDetail(b.dataset.index);
    if (action === 'profile-paper-add') return addProfilePaperForm();
    if (['profile-papers-edit','profile-papers-done','profile-papers-cancel','profile-paper-delete'].includes(action)) {
      if (state.tab !== 'profile' || profileStep !== 2) return;
      if (action === 'profile-papers-edit') {
        if (!profilePapersEditing) profilePapersBeforeEdit = profileDraft.publicationList === null ? null : normalizePublicationRecords({publicationRecords:profileDraft.publicationList});
        profileDraft.publicationList = displayedProfilePapers(); profilePapersEditing = true;
      } else {
        if (!profilePapersEditing) return;
        if (action === 'profile-paper-delete') {
          if (!/^\d+$/.test(b.dataset.index || '')) return;
          const index = Number(b.dataset.index), papers = displayedProfilePapers();
          if (index >= papers.length) return;
          papers.splice(index,1); profileDraft.publicationList = papers;
          profileDraft.customInterests = currentResearchDirections(); persist(); render();
          ($(`[data-action="profile-paper-delete"][data-index="${Math.min(index,papers.length - 1)}"]`) || $('[data-action="profile-paper-add"]'))?.focus({preventScroll:true}); return;
        }
        if (action === 'profile-papers-cancel') profileDraft.publicationList = profilePapersBeforeEdit;
        profilePapersEditing = false; profilePapersBeforeEdit = null; profilePapersExpanded = false;
      }
      profileDraft.customInterests = currentResearchDirections(); persist(); render();
      $(profilePapersEditing ? '[data-action="profile-papers-done"]' : '[data-action="profile-papers-edit"]')?.focus({preventScroll:true}); return;
    }
    if (['profile-research-edit','profile-research-done','profile-research-cancel'].includes(action)) {
      if (state.tab !== 'profile' || profileStep !== 2) return;
      if (action === 'profile-research-edit') {
        if (!profileResearchEditing) profileResearchBeforeEdit = {customInterests:profileDraft.customInterests,researchManual:profileDraft.researchManual};
        profileDraft.customInterests = currentResearchDirections(); profileResearchEditing = true;
        render(); $('#profileResearchDirections')?.focus({preventScroll:true}); return;
      }
      if (!profileResearchEditing) return;
      if (action === 'profile-research-cancel') Object.assign(profileDraft,profileResearchBeforeEdit);
      else profileDraft.researchManual = true;
      profileDraft.customInterests = currentResearchDirections();
      profileResearchEditing = false; profileResearchBeforeEdit = null; persist(); render();
      $('[data-action="profile-research-edit"]')?.focus({preventScroll:true}); return;
    }
    if (action === 'profile-papers-toggle' && state.tab === 'profile' && profileStep === 2) {
      profilePapersExpanded = !profilePapersExpanded; render();
      $('[data-action="profile-papers-toggle"]')?.focus({preventScroll:true}); return;
    }
    if (action === 'profile-cancel') {
      if (identitySwitchBackup) return cancelIdentitySwitch();
      resetProfileSectionEditors();
      profileDraft = normalizeDraft(state.profile || {}); profileEditing = !state.profile;
      profileStep = 1; profileCandidates = null; profileNotice = ''; pendingTab = null; identityManual = false; resolvedIdentity = state.profile ? state.profile.name + '|' + state.profile.affiliation : ''; persist(); render(); return;
    }
    if (action === 'profile-bio-edit') {
      profileBioBeforeEdit = profileDraft.bio;
      profileBioEditing = true; render(); $('#profileBio')?.focus({preventScroll:true}); return;
    }
    if (action === 'profile-bio-done' || action === 'profile-bio-cancel') {
      if (action === 'profile-bio-cancel') profileDraft.bio = profileBioBeforeEdit;
      profileDraft.customInterests = currentResearchDirections();
      profileBioEditing = false; persist(); render(); $('[data-action="profile-bio-edit"]')?.focus({preventScroll:true}); return;
    }
    if (action === 'profile-need') {
      if (!profileQuestionsEnabled) return;
      const kind = b.dataset.kind;
      if (!['person','talk'].includes(kind)) return;
      const options = kind === 'person' ? personNeedOptions : talkNeedOptions;
      if (!Object.hasOwn(options,id)) return;
      const key = kind === 'person' ? 'personNeeds' : 'talkNeeds';
      const arr = profileDraft[key], index = arr.indexOf(id);
      if (index < 0) arr.push(id); else arr.splice(index,1);
      b.setAttribute('aria-pressed',String(arr.includes(id)));
      const field = $('#' + kind + 'NeedNoteField'); if (field) field.hidden = !arr.includes('other');
      if (id === 'other' && arr.includes('other')) $('#' + kind + 'NeedNote')?.focus({preventScroll:true});
      persist(); return;
    }
    if (action === 'correction') return correction(id,b.dataset.kind);
    if (action === 'save-correction') {
      const text = $('#correctionText').value.trim();
      if (!text) { $('#correctionError').textContent = L("Enter a correction.", "请填写需要更正的内容。"); $('#correctionText').focus(); return; }
      state.corrections.push({subject:b.dataset.subject,subjectId:b.dataset.subjectId,subjectKind:b.dataset.subjectKind,text,createdAt:new Date().toISOString()});
      state.corrections = state.corrections.slice(-30); persist(); closeModal(); render(); toast(L("Note saved locally.", "纠错记录已保存在本机。")); return;
    }
    if (action === 'correction-history') return openModal(L("Saved corrections", "本机纠错记录"),`<p class="notice">${L("These notes are stored in this browser only.", "以下记录仅保存在当前浏览器。")}</p>${[...state.corrections].reverse().map(x => `<div class="detail-section"><h3>${escape(x.subject)}</h3><p>${escape(x.text)}</p></div>`).join('')}`);
  });
  listen($('#appModal'),'cancel',e => { e.preventDefault(); closeModal(); });
  listen($('#appModal'),'click',e => { if (e.target === $('#appModal')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal(); } });
  function syncRoute() {
    if (location.hash === handledRouteHash) return;
    if ($('#appModal').open) closeModal(true);
    state.tab = routeTab(location.hash.slice(1));
    render(); window.scrollTo({top:0,behavior:'instant'});
  }
  listen(window,'hashchange',syncRoute);
  listen(window,'popstate',syncRoute);
  render();
  if (!session && profileShowcase && state.tab === 'profile') {
    $('.profile-publications-section')?.scrollIntoView({block:'start',behavior:'instant'});
    if (profileShowcase === 'detail') {
      const trigger = $('[data-action="profile-paper-detail"][data-index="0"]');
      trigger?.focus({preventScroll:true}); trigger?.click();
    }
  }
  }
  mount(preferred === 'zh' ? 'zh' : 'en');
})();
