import React,{useEffect,useMemo,useState} from 'react';

// A source-aware editorial briefing, not a claim that AI or SERP analysis has run.
export default function ContentIntelligenceBrief({project,page,gsc,onSave,onGsc,onSerp,onFacts,onLive,onDecision,onTopics,onRunAll,researchBusy,researchMessage,researchError,researchTask}){
 const decision=project?.seoDecisions?.[page?.id];
 const gscRows=(gsc?.rows||[]).filter(r=>String(r.keyword||'').toLowerCase()===String(page?.primaryKeyword||'').toLowerCase());
 const benchmark=page?.benchmark;
 const facts=String(project?.brandFacts||'').trim();
 const evidence=useMemo(()=>[
  {name:'Project and topical map',ready:!!page,detail:page?.primaryKeyword||'No keyword'},
  {name:'Editorial SEO decision',ready:!!decision,detail:decision?decision.action+' · '+(decision.targetUrl||page.url):'Not reviewed'},
  {name:'Google Search Console (matching query)',ready:gscRows.length>0,detail:gscRows.length?gscRows.length+' matching query rows':'No matching query data loaded'},
  {name:'SERP competitor benchmark',ready:!!benchmark?.analyzed,detail:benchmark?.analyzed?benchmark.analyzed+' competitors analyzed':'Run Research competitors & AEO questions'},
  {name:'Verified business facts (user supplied)',ready:!!facts,detail:facts?'Business facts entered; human verification still required':'Add verified business facts to the project'},
  {name:'Live page content',ready:!!page?.livePageText,detail:page?.livePageText?`${page.livePageText.length} characters extracted — review before optimizing`:'Retrieve or paste existing page text before rewriting'}
 ],[page,decision,gscRows.length,benchmark,facts]);
 const proposed=useMemo(()=>{
  const lines=[
   '# Content Intelligence Brief — '+(page?.title||''),
   'Target URL: '+(decision?.targetUrl||page?.targetUrl||page?.url||''),
   'Primary keyword: '+(page?.primaryKeyword||''),
   'Search intent (project hypothesis): '+(page?.intent||'Needs editorial validation'),
   'Editorial decision: '+(decision?.action||'NOT REVIEWED'),
   'Decision rationale: '+(decision?.notes||'Not supplied'),
   'H1 proposal: '+(page?.plannedH1||page?.title||''),
   'SEO title proposal: '+(page?.plannedSeoTitle||'To be researched'),
   'Meta description proposal: '+(page?.plannedMetaDescription||'To be researched'),
   'Topic gaps (hypotheses): '+((page?.topicGaps||[]).join('; ')||'Not yet assessed'),
   'SERP headings observed: '+((benchmark?.recurring||[]).slice(0,8).map(x=>x.text).join('; ')||'No benchmark loaded'),
   'SERP questions observed: '+((benchmark?.questions||[]).slice(0,8).map(x=>x.question).join('; ')||'No benchmark loaded'),
   'GSC matching keyword: '+(gscRows.length?gscRows.map(x=>`${x.impressions} impressions / ${x.clicks} clicks / position ${Number(x.position||0).toFixed(1)}`).join('; '):'No exact query match loaded'),
   'Business facts provided: '+(facts||'NONE — do not invent MOQ, certifications, lead times or manufacturing capabilities'),
   'Live page text: '+(page?.livePageText||'NOT AVAILABLE — do not assume page content'),
   'Required human checks: verify search intent; validate company facts; check content overlap and current live page; approve headings and metadata.'
  ];return lines.join('\n\n');
 },[page,decision,benchmark,gscRows,facts]);
 const [validation,setValidation]=useState(null);
 const [validationError,setValidationError]=useState('');
 useEffect(()=>{if(!project?.id||!page?.id)return;let active=true;setValidation(null);fetch('/api/growth/projects/'+encodeURIComponent(project.id)+'/pages/'+encodeURIComponent(page.id)+'/validation?mode='+((decision?.action||page?.gapAction)==='optimize'?'optimize':'create')).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error||'Validation unavailable');if(active){setValidation(data);setValidationError('')}}).catch(e=>{if(active)setValidationError(e.message)});return()=>{active=false}},[project,page?.id,page?.benchmark,page?.primaryKeyword,page?.livePageText,decision?.action]);
 const [brief,setBrief]=useState(page?.contentBrief||proposed);
 const [dirty,setDirty]=useState(false);
 useEffect(()=>{setBrief(page?.contentBrief||proposed);setDirty(false)},[page?.id,project?.id]);
 if(!page)return null;
 const missing=evidence.filter(x=>!x.ready).length;
 return <section className="panel" id="content-intelligence-brief">
  <div className="panelhead"><span className="step">3A</span><div><h2>Content Intelligence Brief — {page.title}</h2><p>Evidence checklist and editable briefing before writing. Missing sources are not fabricated.</p></div></div>
  <div className="v3report"><h3>Research validation — mandatory gates</h3>{validationError&&<p role="alert">{validationError}</p>}{!validation&&!validationError&&<p>Checking saved research…</p>}{validation?.checks?.map(c=><div className="v3line" key={c.id}><b>{c.pass?'✓':'✕'} {c.label}</b><small>{c.detail}</small></div>)}{validation&&<p><b>{validation.ready?'All mandatory research gates passed. Review and save the brief.':'Brief saving locked until mandatory research checks pass.'}</b></p>}{validation?.gap?.comparedToExisting&&<><b>Existing-page term gap candidates</b><p>{validation.gap.missing.slice(0,20).map(t=>t.term).join(' · ')||'No lexical gaps identified'}</p><small>{validation.gap.notice}</small></>}</div>
  <p><b>{evidence.length-missing} of {evidence.length} evidence checks available</b> · This is a preparation checklist, not an SEO quality score.</p>
  <div className="growth-table">{evidence.map((x,i)=><div className="v3line" key={x.name}><b>{x.ready?'✓':'○'} {x.name}</b><small>{x.detail}</small><button type="button" className="secondary" disabled={researchBusy} onClick={[onTopics,onDecision,onGsc,onSerp,onFacts,onLive][i]}>{['Review topical map','Review decision','Refresh GSC','Research SERP','Edit business facts','Fetch live page text'][i]}</button></div>)}</div>
  <div className="actions"><button className="secondary" disabled={researchBusy} onClick={onRunAll}>Run missing automatic research</button>{researchBusy&&<span className="hint">{researchTask?.step||'Research running…'}</span>}</div>
  {researchMessage&&<p className="notice" role="status" aria-live="polite">{researchMessage}</p>}{researchError&&<p className="notice" role="alert">Error: {researchError}</p>}
  <p className="hint">Business facts require your verification. A successful research run does not automatically rewrite your saved editorial brief; use Rebuild from current evidence and review before saving.</p>
  <p className="hint">The proposed brief is assembled from currently loaded project information. SERP and GSC information appear only when present; research and generation remain separate actions.</p>
  <label className="wide">Editable content brief<textarea rows={16} value={brief} onChange={e=>{setBrief(e.target.value);setDirty(true)}} /></label>
  <div className="actions"><button className="secondary" onClick={()=>{if(dirty&&!window.confirm('Replace your unsaved edits with the current source snapshot?'))return;setBrief(proposed);setDirty(true)}}>Rebuild from current evidence</button><button className="primary" disabled={!dirty||!brief.trim()||!validation?.ready} onClick={async()=>{await onSave(brief);setDirty(false)}}>Save content brief to project</button></div>
  <p className="hint">Saved brief remains attached to this page. The Step 3B evidence generator uses the saved brief. Rebuild and save it after research to incorporate new findings.</p>
 </section>
}
