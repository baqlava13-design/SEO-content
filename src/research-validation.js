// Evidence gates: deliberately distinguish measured signals from editorial hypotheses.
const norm=s=>String(s||'').trim().toLowerCase();
const words=s=>new Set(norm(s).match(/[\p{L}\p{N}]{3,}/gu)||[]);
export function contentGap(page){
 const benchmark=page?.benchmark||{};
 const source=String(page?.livePageText||page?.content||'');
 const tokens=words(source);
 const terms=(benchmark.terms||[]).slice(0,40).filter(x=>x?.term);
 const gaps=terms.map(t=>({term:t.term,weight:Number(t.count||t.frequency||0),covered:words(t.term).size>0&&[...words(t.term)].every(w=>tokens.has(w))}));
 return {sourceCharacters:source.length,comparedToExisting:source.trim().length>=100,covered:gaps.filter(g=>g.covered),missing:gaps.filter(g=>!g.covered),notice:'Lexical competitor-term gaps are editorial leads, not verified entity relationships or ranking factors.'};
}
export function validateResearch(project,page,{mode='create',requireBrief=false}={}){
 const benchmark=page?.benchmark||{};
 const keyword=norm(page?.primaryKeyword);
 const pages=project?.pages||[];
 const duplicates=pages.filter(p=>p.id!==page?.id&&norm(p.primaryKeyword)===keyword&&keyword);
 const age=Date.now()-Date.parse(benchmark.measuredAt||'');
 const fresh=Number.isFinite(age)&&age>=0&&age<=30*86400000;
 const competitors=(benchmark.competitors||[]).filter(p=>!p.error&&Number(p.wordCount)>=100);
 const gap=contentGap(page);
 const checks=[
  {id:'target',label:'Target keyword and page',pass:keyword.length>=3&&!!page?.url,detail:keyword?`Target: ${keyword}`:'Assign a primary keyword and target URL'},
  {id:'cannibalization',label:'Keyword cannibalization',pass:duplicates.length===0,detail:duplicates.length?`Same keyword on ${duplicates.length} other page(s)`:'No exact keyword duplication'},
  {id:'serp',label:'Recent SERP evidence',pass:fresh&&norm(benchmark.keyword)===keyword,detail:fresh?`Measured ${benchmark.measuredAt||''}`:'Run fresh competitor research for this keyword (30-day limit)'},
  {id:'competitors',label:'Competitor extraction',pass:Number(benchmark.analyzed)>=3&&competitors.length>=3,detail:`${competitors.length} readable competitor pages; minimum 3`},
  {id:'semantic',label:'Topical benchmark',pass:(benchmark.terms||[]).length>=5&&(benchmark.recurring||[]).length>=2,detail:`${(benchmark.terms||[]).length} terms, ${(benchmark.recurring||[]).length} recurring headings; minimum 5 and 2`},
  {id:'original',label:'Original content for optimization',pass:mode!=='optimize'||gap.comparedToExisting,detail:mode==='optimize'?`${gap.sourceCharacters} characters; minimum 100`:'Not required for new pages'},
  {id:'brief',label:'Saved editorial brief',pass:!requireBrief||String(page?.contentBrief||'').trim().length>=150,detail:requireBrief?'Save a reviewed brief (minimum 150 characters)':'Required only before content generation'}
 ];
 return {ready:checks.every(x=>x.pass),checks,mode,keyword,gap,optional:{gsc:'Optional: GSC data is not required for research',brandFacts:'Verify all business claims before publishing',aiVisibility:'Actual AI citations are not measured'},validatedAt:new Date().toISOString()};
}
export function assertResearch(project,page,options){const v=validateResearch(project,page,options);if(!v.ready)throw Error('Research validation failed: '+v.checks.filter(x=>!x.pass).map(x=>x.label+' — '+x.detail).join('; '));return v}
