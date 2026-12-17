// Only cite the proceedings chapter, delivered talk and granted patent.
// Titles come from their visible records. Keep submissions and drafts separate.
(() => {
  'use strict';
  const ui = (en, cn) => document.documentElement?.lang === 'zh-Hans' ? cn : en;
  const chapter='Computational and Experimental Simulations in Engineering: Proceedings of ICCES 2026';
  const symposium='1st International Symposium on Frontiers of Fire Science and Technology';
  const doi='10.1007/978-3-032-41740-4_36';
  const records={
    'pub-icces':{
      type:'incollection', key:'SuICCES2026', author:'Su, Fengxian',
      text:title=>'Su, F. (in press). '+title+'. In K. Zhou (Ed.), '+chapter+'. Springer. DOI '+doi,
      fields:{editor:'Zhou, K.',booktitle:chapter,publisher:'Springer',year:'in press',doi}
    },
    'pub-isffst':{
      type:'misc', key:'SuWangISFFST2025', author:'Su, Fengxian and Wang, X.',
      text:title=>'Su, F., & Wang, X. (2025, November 7–9). '+title+' [Oral presentation]. '+symposium+', Fuzhou, China.',
      fields:{howpublished:'Oral presentation at the '+symposium+', Fuzhou, China',year:'2025',note:'November 7--9'}
    },
    'pub-walker':{
      type:'misc', key:'SuYeGuan2025Walker', author:'Su, Fengxian and Ye, H. and Guan, L.',
      text:title=>'Su, F., Ye, H., & Guan, L. (2025, November 28). '+title+' (Chinese invention patent ZL202510372088.8, grant publication CN120003613B).',
      fields:{howpublished:'Chinese invention patent {ZL202510372088.8}, grant publication {CN120003613B}',year:'2025',note:'Granted November 28, 2025'}
    }
  };
  function create(tag,kind,label){
    const node=document.createElement(tag);
    node.classList.add(kind);
    if (tag==='button') node.type='button';
    if (label) node.textContent=label;
    return node;
  }
  for(const paper of document.querySelectorAll('.pub')){
    const record=records[paper.id];
    if(!record)continue;
    const titleNode=paper.querySelector('.pub-title');
    const title=titleNode.dataset?.originalTitle || titleNode.textContent.trim();
    const fields={author:record.author,title:'{'+title+'}',...record.fields};
    const bib='@'+record.type+'{'+record.key+',\n'+Object.entries(fields)
      .map(([name,value])=>'  '+name+' = {'+value+'}').join(',\n')+'\n}';
    const text=record.text(title);
    const cite=create('button','cite-work',ui('Cite','引用'));
    const panel=create('div','reference-box');
    const toolbar=create('div','reference-controls');
    const output=create('pre','reference-text');
    const plain=create('button','reference-plain',ui('Text','文本'));
    const tex=create('button','reference-bib','BibTeX');
    const status=create('span','reference-status');
    const copy=create('button','reference-copy',ui('Copy','复制'));
    let revision=0;
    panel.id=paper.id+'-reference';
    panel.hidden=true;
    output.tabIndex=0;
    output.setAttribute('aria-label',ui('Citation for ','引用格式 · ')+title);
    status.setAttribute('role','status');
    cite.setAttribute('aria-controls',panel.id);
    cite.setAttribute('aria-expanded','false');
    cite.setAttribute('aria-label',ui('Cite ','引用 · ')+title);
    toolbar.replaceChildren(plain,tex,status,copy);
    panel.replaceChildren(toolbar,output);
    // Keep the citation button outside the native image disclosure.
    paper.append(cite);
    paper.append(panel);

    function format(useBib){
      revision++;
      status.textContent='';
      plain.setAttribute('aria-pressed',String(!useBib));
      tex.setAttribute('aria-pressed',String(useBib));
      output.textContent=useBib?bib:text;
      output.scrollTop=0;
    }
    function reveal(open){
      revision++;
      panel.hidden=!open;
      cite.setAttribute('aria-expanded',String(open));
      if(open)format(false);
    }
    cite.addEventListener('click',()=>reveal(panel.hidden));
    plain.addEventListener('click',()=>format(false));
    tex.addEventListener('click',()=>format(true));
    paper.addEventListener('keydown',e=>{
      if(e.key!=='Escape' || e.defaultPrevented || panel.hidden) return;
      e.preventDefault();
      reveal(false);
      cite.focus();
    });
    copy.addEventListener('click',async()=>{
      const ticket=++revision;
      try {
        await window.navigator.clipboard.writeText(output.textContent);
        if(ticket===revision)status.textContent=ui('Copied','已复制');
      } catch {
        if(ticket!==revision)return;
        // Without clipboard permission the selectable reference stays usable.
        output.focus();
        const selection=window.getSelection?.();
        if(selection?.selectAllChildren){
          selection.selectAllChildren(output);
          status.textContent=ui('Use Copy on the selection','请复制选中的内容');
        } else status.textContent=ui('Select the text to copy','请选中文字并复制');
      }
    });
  }
})();
