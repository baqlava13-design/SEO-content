import React,{useState,useEffect} from 'react';
import {BarChart3,RefreshCw,ExternalLink} from 'lucide-react';
const API=(import.meta.env.VITE_API_URL||'').replace(/\/$/,'');

function normalizedPath(value){try{const u=new URL(value,'https://example.invalid');return decodeURIComponent(u.pathname).replace(/\/+$/,'').toLowerCase()||'/'}catch{return ''}}
function tokens(value){return new Set(String(value||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>3&&!['manufacturer','custom','socks','sock','turkey','wholesale','page'].includes(w)))}
function comparisonRows(planned,crawled){
 const live=(crawled?.pages||[]).map(p=>({...p,path:normalizedPath(p.url)}));
 return planned.map(p=>{
  const target=normalizedPath(p.url||'');
  const exact=target&&live.find(l=>l.path===target);
  if(exact){const issues=[];if(!exact.title)issues.push('Missing title');if(!exact.h1?.length)issues.push('Missing H1');if(!exact.metaDescription)issues.push('Missing meta description');if(/noindex/i.test(exact.robots||''))issues.push('Noindex');return {planned:p,live:exact,status:issues.length?'Optimize':'Existing',reason:issues.length?issues.join(', '):'Exact URL match; basic metadata present'}}
  const a=tokens([p.title,p.primaryKeyword].join(' '));
  const possible=live.map(l=>{const b=tokens([l.title,l.h1?.join(' '),l.path].join(' '));const overlap=[...a].filter(t=>b.has(t)).length;return {l,overlap}}).filter(x=>x.overlap>0).sort((x,y)=>y.overlap-x.overlap)[0];
  if(possible)return {planned:p,live:possible.l,status:'Review',reason:'Possible topic overlap; verify intent and URL manually'};
  return {planned:p,live:null,status:'Create',reason:'No matching URL found in this limited crawl; check sitemap before creating'};
 });
}

export default function Intelligence({project,adminKey}){
 const [result,setResult]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const [crawl,setCrawl]=useState(null),[crawling,setCrawling]=useState(false),[crawlError,setCrawlError]=useState('');
 useEffect(()=>{setResult(null);setError('');setCrawl(null);setCrawlError('')},[project?.id]);
 if(!project)return null;
 const pages=project.pages||[];
 const linked=!!(project.googleAccountId&&project.gscProperty);
 async function load(){setLoading(true);setError('');try{
  const r=await fetch(API+'/api/google/project-search-console?projectId='+encodeURIComponent(project.id),{headers:{'x-admin-key':adminKey||''}});
  const data=await r.json();if(!r.ok)throw Error(data.error||'GSC request failed');if(!data.available)throw Error(data.reason||'GSC unavailable');setResult(data);
 }catch(e){setError(e.message)}finally{setLoading(false)}}
 async function runCrawl(){setCrawling(true);setCrawlError('');try{const r=await fetch(API+'/api/growth/projects/'+encodeURIComponent(project.id)+'/crawl',{method:'POST',headers:{'x-admin-key':adminKey||''}});const d=await r.json();if(!r.ok)throw Error(d.error||'Crawl failed');setCrawl(d)}catch(e){setCrawlError(e.message)}finally{setCrawling(false)}}
 const rows=result?.rows||[];
 const totals=rows.reduce((a,r)=>({clicks:a.clicks+(Number(r.clicks)||0),impressions:a.impressions+(Number(r.impressions)||0)}),{clicks:0,impressions:0});
 const opportunities=rows.filter(r=>Number(r.impressions)>=10&&Number(r.position)>=4&&Number(r.position)<=20).sort((a,b)=>Number(b.impressions)-Number(a.impressions)).slice(0,12);
 const uniqueUrls=new Set(rows.map(r=>(r.keys?.[1])).filter(Boolean));
 const matches=crawl?comparisonRows(pages,crawl):[];
 return <section className="panel" id="website-intelligence"><div className="panelhead"><span className="step"><BarChart3 size={18}/></span><div><h2>V3.5 · Website Intelligence</h2><p>Project-based snapshot. GSC figures are measured; topical-map pages are plans, not a crawl.</p></div></div>
 <div className="growth-grid"><div className="v3report"><b>Planned pages</b><h2>{pages.length}</h2><small>{pages.filter(p=>p.content?.trim()).length} with saved content</small></div><div className="v3report"><b>GSC page URLs</b><h2>{result?uniqueUrls.size:'—'}</h2><small>{result?'Observed in selected GSC period':'Load GSC to measure'}</small></div><div className="v3report"><b>GSC clicks</b><h2>{result?totals.clicks.toLocaleString():'—'}</h2></div><div className="v3report"><b>GSC impressions</b><h2>{result?totals.impressions.toLocaleString():'—'}</h2></div></div>
 <div className="actions"><button className="secondary" disabled={!linked||!adminKey||loading} onClick={load}><RefreshCw size={16}/> {loading?'Loading…':'Refresh project GSC'}</button>{project.website&&<a className="secondary" href={project.website} target="_blank" rel="noopener noreferrer">Open website <ExternalLink size={14}/></a>}</div>
 {!linked&&<p className="hint">No Search Console property assigned. Use Google Account Manager below to connect one. SERP research remains available.</p>}
 {linked&&!adminKey&&<p className="hint">Verify your Admin key in the application header to load Search Console data.</p>}
 {error&&<div className="notice error">{error}</div>}
 {result&&<><p className="hint">Search Console period: {result.start||'—'} – {result.end||'—'}. {rows.length} query/page rows returned. Clicks and impressions are summed over the returned rows; API row limits may affect totals.</p><h3>Search opportunities · positions 4–20</h3><div className="growth-table">{opportunities.length?opportunities.map((r,i)=><div className="v3line" key={i}><b>{r.keyword||r.query||'Unknown query'}</b><small>{r.keys?.[1]||''}</small><small>{r.impressions} impressions · {r.clicks} clicks · position {Number(r.position).toFixed(1)}</small></div>):<p className="hint">No matching queries in the returned dataset.</p>}</div></>}
 <div className="v3report"><h3>V3.5 · Live website crawl</h3><p className="hint">Read-only scan of up to 30 internal HTML pages. It does not modify your topical map or prove Google indexing.</p><button className="secondary" disabled={crawling||!adminKey} onClick={runCrawl}>{crawling?'Scanning website…':'Analyze website URLs'}</button>{crawlError&&<div className="notice error">{crawlError}</div>}{crawl&&<><p><b>{crawl.pages.length} HTML pages scanned</b> · {crawl.errors.length} errors {crawl.partial?'· Partial crawl':''}</p><div className="growth-table">{crawl.pages.map(p=><div className="v3line" key={p.url}><b>{p.title||'Missing title'}</b><small>{p.url}</small><span>H1: {p.h1.join(' | ')||'Missing'}</span><span>Meta: {p.metaDescription||'Missing'}</span><small>{p.internalLinks} internal links · Robots: {p.robots||'unspecified'}</small></div>)}</div>{crawl.errors.length>0&&<p className="hint">Skipped/errors: {crawl.errors.map(e=>e.url+' ('+e.error+')').join('; ')}</p>}</>}</div>
 {crawl&&<div className="v3report"><h3>V3.5 · Topical map vs live website</h3><p className="hint">Conservative URL matching. Existing/Optimize require an exact path match; Review indicates a possible topic overlap. Create is provisional because this crawl is limited to 30 pages and does not inspect sitemaps.</p><div className="growth-grid">{['Existing','Optimize','Review','Create'].map(status=><div className="v3report" key={status}><b>{status}</b><h2>{matches.filter(m=>m.status===status).length}</h2></div>)}</div><div className="growth-table">{matches.map(m=><div className="v3line" key={m.planned.id}><b>{m.planned.title}</b><small>Planned: {m.planned.url||'No URL'} · Keyword: {m.planned.primaryKeyword||'Not set'}</small><span><strong>{m.status}</strong> — {m.reason}</span><small>{m.live?'Live: '+m.live.url:'No live match identified'}</small></div>)}</div><p className="hint">No pages or project records are changed by this comparison. A missing page in the crawl does not prove the page does not exist.</p></div>}
 <p className="hint">Not yet included: sitemap discovery, verified Google index coverage, semantic intent verification or search volume. These require separate checks before claiming a complete site audit.</p>
 </section>;
}
