import React,{useEffect,useState} from 'react';
import {House,Globe,Network,Link2,Search,FileText,CalendarDays,RefreshCw,AlertTriangle,CheckCircle2,ArrowRight} from 'lucide-react';
const API=(import.meta.env.VITE_API_URL||'').replace(/\/$/,'');
async function read(path){const r=await fetch(API+path,{cache:'no-store'});let d;try{d=await r.json()}catch{throw Error('API did not return JSON')};if(!r.ok)throw Error(d.error||'Request failed');return d}
const rootPage=p=>p.isHomepage===true||p.url==='/';
function Pill({ok,partial=false}){return <span className={'v4pill '+(ok?'good':partial?'warn':'todo')}>{ok?'Ready':partial?'Needs attention':'Pending'}</span>}
export default function SeoGuide({adminKey,onProjects,onRoadmap,onContent}){
 const[projects,setProjects]=useState([]),[selected,setSelected]=useState(''),[detail,setDetail]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[stamp,setStamp]=useState(null),[crawlBusy,setCrawlBusy]=useState(false),[crawlMessage,setCrawlMessage]=useState('');
 const refresh=async()=>{setBusy(true);setError('');try{const rows=await read('/api/growth/projects');setProjects(rows);const wanted=selected||sessionStorage.getItem('v34-project-id')||rows[0]?.id||'';const id=rows.some(p=>p.id===wanted)?wanted:(rows[0]?.id||'');setSelected(id);if(id){const p=await read('/api/growth/projects/'+encodeURIComponent(id));setDetail(p)}else setDetail(null);setStamp(new Date())}catch(e){setError(e.message)}finally{setBusy(false)}};
 useEffect(()=>{refresh()},[]);
 useEffect(()=>{if(!selected)return;let active=true;setBusy(true);read('/api/growth/projects/'+encodeURIComponent(selected)).then(p=>{if(active){setDetail(p);setError('');setStamp(new Date())}}).catch(e=>{if(active){setDetail(null);setError(e.message)}}).finally(()=>{if(active)setBusy(false)});return()=>{active=false}},[selected]);
 const analyze=async()=>{
  if(!selected||!detail?.website)return;
  setCrawlBusy(true);setCrawlMessage('Crawling website and saving results…');setError('');
  try{
   const r=await fetch(API+'/api/growth/projects/'+encodeURIComponent(selected)+'/crawl',{method:'POST',headers:{'x-admin-key':adminKey||''}});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Crawl failed');
   const saved=await read('/api/growth/projects/'+encodeURIComponent(selected));
   setDetail(saved);setStamp(new Date());
   setCrawlMessage('Saved '+data.pages.length+' pages · '+data.errors.length+' crawl errors'+(data.partial?' · Partial scan':'')+'.');
  }catch(e){setError('Website analysis failed: '+e.message);setCrawlMessage('Analysis was not completed. Existing project data remains unchanged.');}
  finally{setCrawlBusy(false)}
 };
 const pages=detail?.pages||[],home=pages.find(rootPage),benchmarked=pages.filter(p=>p.benchmark?.analyzed>0).length,briefs=pages.filter(p=>p.contentBrief?.trim()).length,drafts=pages.filter(p=>p.content?.trim()).length;
 const mapped=pages.some(p=>!rootPage(p)),homeKeyword=!!home?.primaryKeyword?.trim(),homeSerp=!!home?.benchmark?.analyzed,homeBrief=!!home?.contentBrief?.trim(),homeDraft=!!home?.content?.trim();
 const crawl=detail?.siteCrawl||detail?.crawl||detail?.siteIntelligence?.crawl||null;
 const hasCrawl=!!(crawl?.scannedAt||detail?.crawledPages?.length||detail?.siteSnapshot?.pages?.length);
 const gscConnected=!!(detail?.googleAccountId&&detail?.gscProperty);
 const architecture=!!detail?.architecture,approved=detail?.architectureApproved===true||detail?.executionPlan?.approved===true;
 const menu=detail?.executionPlan?.menu||detail?.menu||[],hasMenu=menu.some(m=>m.pageIds?.length);
 const schedule=detail?.executionPlan?.pages||[],done=schedule.filter(p=>p.done).length;
 const stages=[
  {icon:Globe,title:'1. Website discovery',description:'Existing or new website, live content and optional Search Console',ready:hasCrawl||(!detail?.website&&detail?.projectType==='new'),partial:!!detail?.website,action:'Open website research',go:'content'},
  {icon:House,title:'2. Homepage — P0',description:home?`Root URL / · ${home.primaryKeyword||'Primary keyword not assigned'}`:'Homepage will be created for this project',ready:homeKeyword&&homeSerp,partial:!!home,action:'Work on homepage',go:'home'},
  {icon:Network,title:'3. Semantic topical map',description:mapped?`${pages.length} pages · ${hasMenu?'navigation proposal available':'menu still needed'}`:'No topical map yet (homepage is tracked separately)',ready:mapped,partial:false,action:'Open topical mapping',go:'content'},
  {icon:Link2,title:'4. Architecture & internal linking',description:approved?'Roadmap approved':architecture?'Architecture analyzed; approval pending':'Review menu, page roles and linking opportunities',ready:approved,partial:architecture||hasMenu,action:'Review website roadmap',go:'roadmap'},
  {icon:Search,title:'5. SERP & content benchmark',description:`${benchmarked} of ${pages.length} pages benchmarked · Homepage ${homeSerp?'ready':'pending'}`,ready:homeSerp,partial:benchmarked>0,action:'Research homepage',go:'home'},
  {icon:FileText,title:'6. Publication-ready content',description:`${briefs} briefs · ${drafts} drafts · Homepage ${homeDraft?'draft available':'not drafted'}`,ready:homeDraft,partial:briefs>0||drafts>0,action:'Open Content Studio',go:'home'},
  {icon:CalendarDays,title:'7. Execution & monitoring',description:schedule.length?`${done}/${schedule.length} planned pages done · ongoing monitoring not yet automated`:'No approved production schedule; monitoring not yet automated',ready:false,partial:schedule.length>0,action:'Open schedule',go:'roadmap'}
 ];
 const navigate=(where)=>{if(selected){sessionStorage.setItem('v34-project-id',selected);sessionStorage.setItem('v38-roadmap-project',selected)}if(where==='home'&&home){sessionStorage.setItem('v38-selected-page-id',home.id)}if(where==='roadmap')onRoadmap();else if(where==='projects')onProjects();else onContent()};
 const next=detail?.website&&!hasCrawl?{title:'Analyze your website',description:'Crawl existing pages and save the results to this project.',go:'analyze'}:!home?{title:'Initialize homepage',description:'The website homepage must be present before creating a topical map.',go:'projects'}:!mapped?{title:'Discover candidate topics',description:'Create a topical map in the existing project workspace. It is an AI proposal until validated.',go:'content'}:!homeKeyword?{title:'Set the homepage primary keyword',description:'Open the homepage in Topical Growth, then validate its main search intent before SERP research.',go:'home'}:!homeSerp?{title:'Benchmark the homepage',description:'Research competing pages and save a Content Intelligence Brief before generating content.',go:'home'}:!approved?{title:'Review the semantic architecture',description:'Check the menu, page intent and internal links before approving the roadmap.',go:'roadmap'}:!homeDraft?{title:'Optimize the homepage',description:'Use the saved research to create or improve the homepage first.',go:'home'}:{title:'Continue the execution plan',description:'Work through the prioritized pages and verify published changes.',go:'roadmap'};
 return <>
 <section className="panel v4command"><div className="panelhead"><span className="step"><Network size={19}/></span><div><h2>Semantic SEO Command Center</h2><p>One project, one workflow. Statuses reflect saved evidence, not assumed research.</p></div></div>
 <div className="v4toolbar"><label>Active website <select value={selected} onChange={e=>{setSelected(e.target.value);sessionStorage.setItem('v34-project-id',e.target.value)}}><option value="">Select a project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name||p.website||p.id}</option>)}</select></label><button className="secondary" onClick={refresh} disabled={busy}><RefreshCw size={16}/> {busy?'Refreshing…':'Refresh status'}</button><button className="secondary" onClick={()=>navigate('projects')}>Manage projects</button>{detail?.website&&<button className="secondary" disabled={crawlBusy||busy} onClick={analyze}>{crawlBusy?'Analyzing…':'Analyze website'}</button>}</div>
 {crawlMessage&&<p role="status" aria-live="polite" className="hint">{crawlMessage}</p>}{error&&<div className="notice error" role="alert"><AlertTriangle size={17}/>{error}</div>}
 {!detail?<div className="empty"><h3>No project selected</h3><p>Create a new or existing website project to begin.</p><button className="primary" onClick={()=>navigate('projects')}>Create project <ArrowRight size={16}/></button></div>:<>
 <div className="v4stats"><div><small>TOPICAL MAP</small><strong>{pages.filter(p=>!rootPage(p)).length}</strong><span>Topic pages mapped</span></div><div><small>HOMEPAGE</small><strong>{homeDraft?'Draft':homeSerp?'Researched':home?'Pending':'Missing'}</strong><span>Priority P0</span></div><div><small>SERP RESEARCH</small><strong>{benchmarked}/{pages.length}</strong><span>Pages benchmarked</span></div><div><small>CONTENT</small><strong>{drafts}</strong><span>Saved drafts</span></div></div>
 <div className="v4next"><div><b>Next recommended action: {next.title}</b><p>{next.description}</p></div><button className="primary" disabled={crawlBusy} onClick={()=>next.go==='analyze'?analyze():navigate(next.go)}>{crawlBusy?'Analyzing…':'Continue'} <ArrowRight size={16}/></button></div>
 <p className="hint">Project: {detail.website||detail.name||'New website'} · Type: {detail.projectType||'existing'} · GSC: {gscConnected?'Configured (authentication not tested — use Google Integrations)':'Not connected (optional)'} {stamp?'· Dashboard refreshed '+stamp.toLocaleTimeString():''}</p>
 </>}
 </section>
 {detail&&<section className="panel"><div className="panelhead"><span className="step"><CheckCircle2 size={18}/></span><div><h2>Workflow & research status</h2><p>Open the relevant tool directly. Missing research stays visible and can be completed without starting over.</p></div></div><div className="v4stages">{stages.map(s=><div className="v4stage" key={s.title}><s.icon size={22} className="v4stageicon"/><div className="v4stagebody"><b>{s.title}</b><p>{s.description}</p></div><Pill ok={s.ready} partial={s.partial}/><button className="secondary" onClick={()=>navigate(s.go)}>{s.action} <ArrowRight size={14}/></button></div>)}</div><p className="hint">A pending status does not necessarily mean a failed request. Live crawl, GSC retrieval, SERP analysis and continuous monitoring are not yet orchestrated by this dashboard. Existing research tools remain available.</p></section>}
 </>;
}
