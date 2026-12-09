import 'dotenv/config';
import express from 'express';
import {createHash,randomUUID} from 'node:crypto';
import {crawlSite,discoverSitemap,fetchLivePageText} from './site-crawler.js';
import cors from 'cors';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {googleStatus,googleAuthorize,googleCallback,searchConsole,keywordIdeas,research,evaluateDraft} from './intelligence.js';
import {listProjects,getProject,saveProject,deleteProject,buildMap,writePage,cleanWebsite,planArchitecture} from './growth.js';
import {googleAccountsStatus,beginGoogleConnect,finishGoogleConnect,listGoogleProperties,googleSearchData,removeGoogleAccount,migrateLegacyGoogleAccount} from './google-accounts.js';
import { dbOpen, serp, page, analyze, generateBrief, renderBrief, scoreDraft, slug } from './core.js';
import {validateResearch,assertResearch} from './research-validation.js';
const app=express();
app.disable('x-powered-by');
app.use(express.json({limit:'2mb'}));
const origins=(process.env.FRONTEND_ORIGIN||'').split(',').map(x=>x.trim()).filter(Boolean);
app.use(cors({origin:(origin,cb)=>cb(null,!origin||origins.includes(origin))}));
const dir=process.env.DATA_DIR||process.cwd();
mkdirSync(dir,{recursive:true});
process.chdir(dir);
mkdirSync('briefs',{recursive:true});
const tasks=new Map();
const pendingProjectResets=new Map();
const projectHash=p=>createHash('sha256').update(JSON.stringify(p)).digest('hex');
const cleanKeyword=x=>{if(typeof x!=='string'||!x.trim()||x.length>180)throw Error('Keyword must be 1–180 characters');return x.trim()};
const findBrief=keyword=>{const files=readdirSync('briefs').filter(f=>f.startsWith(slug(keyword)+'-')&&/^.+-\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().reverse();if(!files.length)throw Error('No brief found for this keyword. Generate one first.');return {filename:files[0],markdown:readFileSync(join('briefs',files[0]),'utf8')}};
const googleGuard=(req,res,next)=>{if(!process.env.ADMIN_API_KEY)return res.status(503).json({error:'Set ADMIN_API_KEY on Railway to enable Google integrations'});if(req.get('x-admin-key')!==process.env.ADMIN_API_KEY)return res.status(401).json({error:'Invalid admin key'});next()};
app.get('/api/admin/verify',googleGuard,(_req,res)=>res.json({ok:true}));

// One-time disaster-recovery export. Authenticated; no OAuth credentials or API keys included.
// SQLite's online backup API creates a consistent snapshot even in WAL mode.
app.get('/api/admin/backup',googleGuard,async(_req,res)=>{
 const temp=mkdtempSync(join(tmpdir(),'seo-export-'));
 try{
  const files=[];
  const add=(relative,absolute)=>{
   const size=statSync(absolute).size;
   if(size>30_000_000)throw Error('Backup item too large: '+relative);
   files.push({path:relative,size,base64:readFileSync(absolute).toString('base64')});
  };
  // Export only project JSON and briefs; never OAuth token files.
  for(const folder of ['growth-projects','briefs']){
   const base=join(dir,folder);
   if(!existsSync(base))continue;
   for(const name of readdirSync(base)){
    if(!/^[a-zA-Z0-9._-]+$/.test(name))continue;
    const path=join(base,name);
    if(statSync(path).isFile()&&(name.endsWith('.json')||name.endsWith('.md')))add(folder+'/'+name,path);
   }
  }
  const db=dbOpen();
  try{const dest=join(temp,'seo.sqlite');await db.backup(dest);add('.cache/seo.sqlite',dest)}finally{db.close()}
  res.set({'Cache-Control':'no-store','Content-Type':'application/json','Content-Disposition':'attachment; filename="seo-content-backup.json"','X-Content-Type-Options':'nosniff'});
  res.json({format:'seo-content-backup-v1',createdAt:new Date().toISOString(),files});
 }catch(e){if(!res.headersSent)res.status(500).json({error:'Backup failed: '+e.message})}
 finally{rmSync(temp,{recursive:true,force:true})}
});


app.get('/api/google/status',(_req,res)=>{try{res.json({...googleAccountsStatus(),adminKeyRequired:true})}catch(e){res.status(500).json({error:e.message})}});
app.get('/api/google/connect',googleGuard,(req,res)=>{try{res.json({url:beginGoogleConnect()})}catch(e){res.status(400).json({error:e.message})}});
app.get('/api/google/callback',async(req,res)=>{try{await finishGoogleConnect(req.query.code,req.query.state);res.type('html').send('<h2>Google account connected.</h2><p>Return to SEO Content Engine and refresh.</p>')}catch(e){res.status(400).type('text').send('Google connection failed: '+e.message)}});
app.get('/api/google/accounts',googleGuard,(_req,res)=>{try{res.json(googleAccountsStatus().accounts)}catch(e){res.status(500).json({error:e.message})}});
// Verify live Google access instead of treating a stored token as a working connection.
app.get('/api/google/accounts/:id/health',googleGuard,async(req,res)=>{
 try{
  const accounts=googleAccountsStatus().accounts;
  if(!accounts.some(a=>a.id===req.params.id))return res.status(404).json({status:'not_connected',error:'Account not found'});
  const properties=await listGoogleProperties(req.params.id);
  res.set('Cache-Control','no-store').json({status:'connected',checkedAt:new Date().toISOString(),propertyCount:properties.length});
 }catch(e){
  const message=String(e.message||'Google authentication failed');
  const expired=/expired|revoked|invalid_grant|token refresh|invalid credentials/i.test(message);
  res.set('Cache-Control','no-store').status(expired?401:502).json({status:expired?'expired':'error',error:expired?'Google authorization expired or was revoked. Reconnect this Google account.':message});
 }
});
app.get('/api/google/accounts/:id/properties',googleGuard,async(req,res)=>{try{res.json(await listGoogleProperties(req.params.id))}catch(e){res.status(400).json({error:e.message})}});
app.delete('/api/google/accounts/:id',googleGuard,(req,res)=>{try{removeGoogleAccount(req.params.id);res.json({ok:true})}catch(e){res.status(400).json({error:e.message})}});
app.post('/api/google/migrate-legacy',googleGuard,(req,res)=>{try{res.json(migrateLegacyGoogleAccount())}catch(e){res.status(400).json({error:e.message})}});
app.get('/api/google/search-console',googleGuard,async(req,res)=>{try{const id=String(req.query.accountId||'');const site=String(req.query.site||'');if(!id)return res.json({available:false,reason:'No Google account selected',rows:[]});res.json(await googleSearchData(id,site,{dimensions:['query'],maxRows:25000}))}catch(e){res.status(400).json({error:e.message})}});
app.get('/api/google/project-search-console',googleGuard,async(req,res)=>{try{const p=getProject(String(req.query.projectId||''));if(!p.googleAccountId||!p.gscProperty)return res.json({available:false,reason:'No Search Console property assigned; Serper remains available',rows:[]});if(!googleAccountsStatus().accounts.some(a=>a.id===p.googleAccountId))return res.json({available:false,reason:'Saved Google connection is missing. Reconnect Google and reassign this project’s Search Console property.',rows:[],reconnectRequired:true});res.json(await googleSearchData(p.googleAccountId,p.gscProperty,{dimensions:['query','page'],maxRows:25000}))}catch(e){res.status(400).json({error:e.message})}});
app.patch('/api/growth/projects/:id/google',googleGuard,async(req,res)=>{try{const p=getProject(req.params.id);const accountId=String(req.body?.accountId||'');const property=String(req.body?.property||'');if(accountId||property){if(!accountId||!property)throw Error('Select both account and property');const properties=await listGoogleProperties(accountId);if(!properties.some(x=>x.siteUrl===property))throw Error('Property not accessible to selected Google account')}p.googleAccountId=accountId||null;p.gscProperty=property||null;res.json(saveProject(p))}catch(e){res.status(400).json({error:e.message})}});
app.post('/api/google/keyword-ideas',googleGuard,async(req,res)=>{try{if(!process.env.GOOGLE_ADS_DEVELOPER_TOKEN)throw Error('Google Ads Keyword Planner is not enabled. Use Serper keyword research.');const keywords=(req.body?.keywords||[]).filter(x=>typeof x==='string').slice(0,10);if(!keywords.length)throw Error('Keywords required');res.json({ideas:await keywordIdeas(keywords,String(req.body?.language||'1000'),String(req.body?.geo||'2840'))})}catch(e){res.status(400).json({error:e.message})}});
app.post('/api/growth/projects/:id/crawl',googleGuard,async(req,res)=>{
 try{const p=getProject(req.params.id);if(!p.website)throw Error('Project has no website');
 const result=await crawlSite(p.website,{limit:30});
 // Re-read after the network request: preserve edits made while the crawl was running.
 const latest=getProject(req.params.id);
 latest.siteCrawl=result;
 latest.workflowStage=latest.workflowStage||'analysis';
 saveProject(latest);
 res.json(result);
 }catch(e){res.status(400).json({error:e.message})}
});
// Register a live URL for optimization without changing existing topical-map pages or drafts.
app.post('/api/growth/projects/:id/existing-page',googleGuard,(req,res)=>{
 try{
  const project=getProject(req.params.id);
  const site=new URL(project.website);
  const candidate=new URL(String(req.body?.url||''),site);
  if(!['http:','https:'].includes(candidate.protocol)||candidate.hostname.replace(/^www\./,'').toLowerCase()!==site.hostname.replace(/^www\./,'').toLowerCase()||candidate.port&&candidate.port!==site.port)throw Error('URL must belong to this project website');
  const path=candidate.pathname.replace(/\/+/g,'/').replace(/\/$/,'')||'/';
  if(path.length>300)throw Error('Page URL is too long');
  const normalize=value=>{try{return new URL(value||'/',site).pathname.replace(/\/+/g,'/').replace(/\/$/,'')||'/'}catch{return ''}};
  let page=project.pages.find(x=>normalize(x.targetUrl||x.url)===path||normalize(x.url)===path);
  if(!page){
   if(project.pages.length>=250)throw Error('Project page limit reached');
   const crawled=(project.siteCrawl?.pages||[]).find(x=>normalize(x.url)===path);
   const title=String(req.body?.title||crawled?.title||path.split('/').filter(Boolean).pop()||'Homepage').slice(0,160);
   const id='existing-'+randomUUID().slice(0,12);
   page={id,title,url:path,isHomepage:path==='/',primaryKeyword:'',secondaryKeywords:[],intent:'commercial',type:'commercial',cluster:'existing content',priority:path==='/'?0:2,rationale:'Existing published URL. Validate search intent and primary keyword before research.',status:'planned',content:'',gapAction:'optimize',targetUrl:path};
   project.pages.push(page);
  }
  saveProject(project);
  res.json({pageId:page.id,project});
 }catch(e){res.status(400).json({error:e.message})}
});
app.post('/api/growth/projects/:id/pages/:pageId/live-text',googleGuard,async(req,res)=>{
 try{
  const p=getProject(req.params.id),page=p.pages.find(x=>x.id===req.params.pageId);
  if(!page)throw Error('Page not found');
  const target=p.seoDecisions?.[page.id]?.targetUrl||page.targetUrl||page.url;
  if(!target)throw Error('No target URL for this page');
  const result=await fetchLivePageText(p.website,target);
  page.livePageText=result.content;page.livePageSource={url:result.url,extractedAt:result.extractedAt,warning:result.warning};
  saveProject(p);res.json(result);
 }catch(e){res.status(400).json({error:e.message})}
});
app.post('/api/growth/projects/:id/sitemap',googleGuard,async(req,res)=>{
 try{const p=getProject(req.params.id);if(!p.website)throw Error('Project has no website');res.json(await discoverSitemap(p.website))}
 catch(e){res.status(400).json({error:e.message})}
});
app.patch('/api/growth/projects/:id/seo-decisions',googleGuard,(req,res)=>{
 try{
  const p=getProject(req.params.id),decisions=req.body?.decisions;
  if(!decisions||typeof decisions!=='object'||Array.isArray(decisions))throw Error('Invalid decisions');
  const allowed=new Set(['Keep','Optimize','Merge','Create','Defer']);
  const next={...(p.seoDecisions||{})};
  for(const [id,d] of Object.entries(decisions)){
   if(!p.pages.some(page=>page.id===id))throw Error('Unknown page: '+id);
   if(d===null){delete next[id];continue}
   if(!d||!allowed.has(d.action)||typeof d.notes!=='string'||d.notes.length>500||typeof d.targetUrl!=='string'||d.targetUrl.length>500)throw Error('Invalid decision');
   next[id]={action:d.action,notes:d.notes,targetUrl:d.targetUrl,reviewedAt:new Date().toISOString()};
  }
  p.seoDecisions=next;res.json({decisions:saveProject(p).seoDecisions||{}});
 }catch(e){res.status(400).json({error:e.message})}
});
app.get('/api/health',(_req,res)=>res.json({ok:true}));
app.post('/api/brief',async(req,res)=>{
 let keyword;try{keyword=cleanKeyword(req.body?.keyword)}catch(e){return res.status(400).json({error:e.message})}
 const id=crypto.randomUUID();const task={id,status:'running',step:'Starting SERP analysis',keyword};tasks.set(id,task);res.status(202).json({id});
 (async()=>{let db;try{
  db=dbOpen();
  console.log(`[${id}] SERP lookup: ${keyword}`);
  const results=await serp(db,keyword);
  const pages=new Array(results.length);
  let completed=0;
  // Bounded concurrency prevents a single slow competitor from blocking all others.
  const worker=async()=>{while(true){const i=cursor++;if(i>=results.length)return;const r=results[i];
    const extracted=await page(db,r.url);
    pages[i]={...extracted,url:r.url,title:extracted.title||r.title};
    completed++;task.step=`Reading competitors ${completed}/${results.length}`;
    console.log(`[${id}] Competitor ${completed}/${results.length}: ${extracted.error?'failed ('+extracted.error+')':'extracted'} ${r.url}`);
  }};
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(3,results.length)},()=>worker()));
  task.step='Calculating competitor statistics';
  const stats=analyze(pages);
  task.step='Generating AI brief';console.log(`[${id}] Generating AI brief from ${stats.analyzed} pages`);
  const plan=await generateBrief(keyword,stats,pages);
  const date=new Date().toISOString().slice(0,10);
  const filename=`${slug(keyword)}-${date}.md`;
  const markdown=renderBrief(keyword,stats,plan,pages,date);
  writeFileSync(join('briefs',filename),markdown);
  Object.assign(task,{status:'complete',step:'Complete',filename,markdown,stats:{analyzed:stats.analyzed,failed:stats.failed,medianWordCount:stats.medianWordCount,terms:stats.terms,recurring:stats.recurring},pages:pages.map(p=>({url:p.url,title:p.title,error:p.error,wordCount:p.wordCount}))});
  console.log(`[${id}] Brief complete: ${filename}`);
 }catch(e){console.error(`[${id}] Brief failed:`,e);Object.assign(task,{status:'error',step:'Failed',error:e.message})}finally{db?.close()}})();
});
app.get('/api/tasks/:id',(req,res)=>{const task=tasks.get(req.params.id);if(!task)return res.status(404).json({error:'Task not found'});res.json(task)});
app.get('/api/brief',(req,res)=>{try{const keyword=cleanKeyword(req.query.keyword);res.json(findBrief(keyword))}catch(e){res.status(404).json({error:e.message})}});
app.post('/api/score',(req,res)=>{try{const keyword=cleanKeyword(req.body?.keyword);const draft=req.body?.draft;if(typeof draft!=='string'||draft.length>1_000_000)throw Error('Draft must be Markdown under 1 MB');const brief=findBrief(keyword);res.json({filename:brief.filename,...scoreDraft(draft,brief.markdown)})}catch(e){res.status(400).json({error:e.message})}});
// Growth projects are stored on the existing Railway DATA_DIR volume.
app.get('/api/growth/projects',(_req,res)=>{try{res.json(listProjects())}catch(e){res.status(500).json({error:e.message})}});
app.get('/api/growth/projects/:id',(req,res)=>{try{res.json(getProject(req.params.id))}catch(e){res.status(404).json({error:e.message})}});

// V3.4: destructive actions require the existing admin API key.
// Project-specific reset: backup must be obtained first; no bare DELETE is permitted.
app.post('/api/growth/projects/:id/reset-backup',googleGuard,(req,res)=>{
 try{
  const p=getProject(req.params.id);
  const token=randomUUID();
  const expiresAt=Date.now()+10*60*1000;
  pendingProjectResets.set(token,{id:p.id,hash:projectHash(p),expiresAt});
  res.set('Cache-Control','no-store');
  res.json({format:'seo-content-project-backup-v1',createdAt:new Date().toISOString(),project:p,resetToken:token,expiresAt:new Date(expiresAt).toISOString()});
 }catch(e){res.status(404).json({error:e.message})}
});
app.delete('/api/growth/projects/:id',googleGuard,(req,res)=>{
 try{
  const token=String(req.body?.resetToken||'');
  const pending=pendingProjectResets.get(token);
  if(!pending||pending.id!==req.params.id||Date.now()>pending.expiresAt)return res.status(409).json({error:'Download a fresh project backup before deleting.'});
  const p=getProject(req.params.id);
  if(projectHash(p)!==pending.hash)return res.status(409).json({error:'Project changed after backup. Download a new backup.'});
  if(req.body?.confirmName!==(p.name||p.website||p.businessDescription||p.id))return res.status(400).json({error:'Project name confirmation does not match.'});
  // Retain a server-side recovery copy even if the browser download was misplaced.
  const archiveDir=join(dir,'deleted-project-backups');mkdirSync(archiveDir,{recursive:true});
  const archivePath=join(archiveDir,p.id+'-'+Date.now()+'.json');
  writeFileSync(archivePath,JSON.stringify({format:'seo-content-project-backup-v1',project:p,deletedAt:new Date().toISOString()},null,2),{flag:'wx',mode:0o600});
  const result=deleteProject(req.params.id);
  pendingProjectResets.delete(token);
  res.json({...result,archived:true});
 }catch(e){res.status(400).json({error:e.message})}
});
app.patch('/api/growth/projects/:id/name',googleGuard,(req,res)=>{try{const p=getProject(req.params.id);const name=String(req.body?.name||'').trim();if(!name||name.length>100)throw Error('Project name must be 1–100 characters');p.name=name;res.json(saveProject(p))}catch(e){res.status(400).json({error:e.message})}});
// Website-first project setup: no seed keyword is required.
// V3.5: persist project context before any paid AI research.
app.post('/api/workspace/projects',(req,res)=>{
 try{
 const projectType=req.body?.projectType==='new'?'new':'existing';
 const website=String(req.body?.website||'').trim()?cleanWebsite(String(req.body.website).trim()):'';
 if(projectType==='existing'&&!website)throw Error('Website URL is required for an existing website');
 const businessDescription=String(req.body?.businessDescription||'').trim().slice(0,2000);
 if(projectType==='new'&&businessDescription.length<15)throw Error('Describe the business and its services (at least 15 characters)');
 const name=String(req.body?.name||'').trim().slice(0,100)||(website?new URL(website).hostname:'New SEO website');
 const market=String(req.body?.market||'Netherlands / Dutch').slice(0,120);
 const audience=String(req.body?.audience||'').slice(0,500);
 // Existing websites have one canonical project; resume rather than duplicate.
 const canonical=website?new URL(website).hostname.toLowerCase().replace(/^www\./,''):'';
 const existing=canonical&&listProjects().find(p=>p.website&&new URL(p.website).hostname.toLowerCase().replace(/^www\./,'')===canonical);
 if(existing)return res.json({project:getProject(existing.id),resumed:true});
 const id=slug(name).slice(0,55)+'-'+crypto.randomUUID().slice(0,8);
 const project=saveProject({id,name,projectType,website,businessDescription,market,audience,seedKeywords:[],brandFacts:'',pages:website?[{id:'homepage',title:'Homepage',url:'/',isHomepage:true,primaryKeyword:'',secondaryKeywords:[],intent:'commercial',type:'pillar',cluster:'homepage',priority:1,rationale:'Review the live homepage and validate its primary keyword.',status:'planned',content:'',gapAction:'review'}]:[],menu:[],strategy:'',architectureApproved:false,workflowStage:'analysis',researchCaveat:'Research has not yet been performed. No site crawl, GSC or SERP benchmark is implied.'});
 res.status(201).json({project,resumed:false});
 }catch(e){res.status(400).json({error:e.message})}
});
// Explicit, opt-in topic discovery on an existing project. Never overwrite saved pages.
app.post('/api/workspace/projects/:id/discover',(req,res)=>{
 let project;try{project=getProject(req.params.id);if(project.pages?.some(p=>!p.isHomepage&&p.url!=='/'))throw Error('This project already has a topical map. Existing content was not replaced.')}catch(e){return res.status(400).json({error:e.message})}
 const task={id:crypto.randomUUID(),status:'running',step:'Discovering candidate topics (AI hypotheses)'};tasks.set(task.id,task);res.status(202).json({id:task.id});
 (async()=>{try{const map=await buildMap({website:project.website,seedKeywords:[],market:project.market,audience:project.audience,businessDescription:project.businessDescription});const latest=getProject(project.id);if(latest.pages?.some(p=>!p.isHomepage&&p.url!=='/'))throw Error('Project now has a topical map; refusing to overwrite');
 const existingHome=latest.pages?.find(p=>p.isHomepage||p.url==='/');
 const generatedHome=map.pages.find(p=>p.url==='/'||p.isHomepage);
 const otherPages=map.pages.filter(p=>p!==generatedHome&&p.url!=='/');
 const homepage=existingHome||generatedHome;
 if(homepage){homepage.url='/';homepage.isHomepage=true;homepage.priority=1;}
 const ids=new Set([homepage?.id,...otherPages.map(p=>p.id)]);
 const cleanMenu=(map.menu||[]).map(g=>({...g,pageIds:(g.pageIds||[]).filter(id=>id!==homepage?.id&&id!==generatedHome?.id&&ids.has(id))}));
 latest.pages=[...(homepage?[homepage]:[]),...otherPages];
 latest.menu=cleanMenu;latest.strategy=map.strategy;
 latest.workflowStage='architecture';latest.architectureApproved=false;
 saveProject(latest);Object.assign(task,{status:'complete',step:'Candidate topical map ready (not SERP validated)',project:latest})}catch(e){Object.assign(task,{status:'error',error:e.message})}})();
});
app.patch('/api/growth/projects/:id/approval',(req,res)=>{try{const p=getProject(req.params.id);p.architectureApproved=req.body?.approved===true;res.json(saveProject(p))}catch(e){res.status(400).json({error:e.message})}});

app.post('/api/growth/projects',async(req,res)=>{
 try{
 const website=cleanWebsite(String(req.body?.website||''));
 const seedKeywords=String(req.body?.seedKeywords||'').split(/[\n,]/).map(x=>x.trim()).filter(Boolean).slice(0,12);
 if(!seedKeywords.length)throw Error('Enter at least one seed keyword');
 const market=String(req.body?.market||'International').slice(0,120);
 const audience=String(req.body?.audience||'').slice(0,500);
 const brandFacts=String(req.body?.brandFacts||'').slice(0,4000);
 const id=slug(new URL(website).hostname)+'-'+Date.now().toString(36);
 const task={id:crypto.randomUUID(),status:'running',step:'Generating topical map'};tasks.set(task.id,task);res.status(202).json({id:task.id,projectId:id});
 (async()=>{try{const map=await buildMap({website,seedKeywords,market,audience});const p=saveProject({id,website,seedKeywords,market,audience,brandFacts,...map});Object.assign(task,{status:'complete',step:'Map ready',project:p})}catch(e){console.error('Growth map failed',e);Object.assign(task,{status:'error',error:e.message})}})();
 }catch(e){res.status(400).json({error:e.message})}
});
app.post('/api/growth/projects/:id/architecture',(req,res)=>{
 let project;try{project=getProject(req.params.id)}catch(e){return res.status(404).json({error:e.message})}
 const existingUrls=String(req.body?.existingUrls||'').split(/[\n,]/).map(s=>s.trim()).filter(Boolean).slice(0,150);
 const task={id:crypto.randomUUID(),status:'running',step:'Reviewing topical gaps, existing URLs and metadata'};tasks.set(task.id,task);res.status(202).json({id:task.id});
 (async()=>{try{const plan=await planArchitecture(project,existingUrls);project.existingUrls=existingUrls;project.architecture=plan;for(const proposed of plan.pages){const pg=project.pages.find(p=>p.id===proposed.id);if(!pg)continue;pg.plannedH1=proposed.h1;pg.plannedSeoTitle=proposed.seoTitle;pg.plannedMetaDescription=proposed.metaDescription;pg.gapAction=proposed.action;pg.targetUrl=proposed.targetUrl;pg.topicGaps=proposed.topicGaps;pg.gapReason=proposed.reason;pg.internalLinkSuggestions=proposed.internalLinkSuggestions}saveProject(project);Object.assign(task,{status:'complete',step:'Architecture review ready',project})}catch(e){Object.assign(task,{status:'error',error:e.message})}})();
});
app.get('/api/growth/projects/:id/pages/:pageId/validation',(req,res)=>{try{const project=getProject(req.params.id),page=project.pages.find(p=>p.id===req.params.pageId);if(!page)return res.status(404).json({error:'Page not found'});res.json(validateResearch(project,page,{mode:String(req.query.mode||'create'),requireBrief:req.query.requireBrief==='true'}))}catch(e){res.status(400).json({error:e.message})}});
app.post('/api/growth/projects/:id/pages/:pageId/research',(req,res)=>{
 let p;try{p=getProject(req.params.id);if(!p.pages.some(x=>x.id===req.params.pageId))throw Error('Page not found')}catch(e){return res.status(404).json({error:e.message})}
 const task={id:crypto.randomUUID(),status:'running',step:'Benchmarking Google competitors and buyer questions'};tasks.set(task.id,task);res.status(202).json({id:task.id});
 (async()=>{try{const pg=p.pages.find(x=>x.id===req.params.pageId);const result=await research(pg.primaryKeyword);pg.benchmark=result;pg.quality=pg.content?evaluateDraft(pg.content,result):null;saveProject(p);Object.assign(task,{status:'complete',step:'Research ready',project:p})}catch(e){Object.assign(task,{status:'error',error:e.message})}})();
});
// One-click production workflow: reuse the existing benchmark unless explicitly refreshed.
app.post('/api/growth/projects/:id/pages/:pageId/produce',(req,res)=>{
 let project;try{project=getProject(req.params.id);if(!project.pages.some(x=>x.id===req.params.pageId))throw Error('Page not found')}catch(e){return res.status(404).json({error:e.message})}
 const task={id:crypto.randomUUID(),status:'running',step:'Preparing competitor benchmark'};tasks.set(task.id,task);res.status(202).json({id:task.id});
 (async()=>{try{const pg=project.pages.find(x=>x.id===req.params.pageId);
  if(!pg.benchmark||req.body?.refreshResearch===true){task.step='Researching ranking pages and AEO questions';pg.benchmark=await research(pg.primaryKeyword);saveProject(project)}
  assertResearch(project,pg,{mode:'create',requireBrief:true});task.step='Writing SEO + AEO content';const output=await writePage(project,pg);
  Object.assign(pg,{content:output.markdown,seoTitle:output.seoTitle,metaDescription:output.metaDescription,faq:output.faq,verificationNotes:output.verificationNotes,quality:output.quality,status:'draft',editorNotes:''});
  saveProject(project);Object.assign(task,{status:'complete',step:'Draft ready for human review',project,selectedPageId:pg.id});
 }catch(e){console.error('Produce page failed',e);Object.assign(task,{status:'error',error:e.message})}})();
});
// V3.5 Step 3B: explicit evidence-based generation; never silently overwrite an existing page.
app.post('/api/growth/projects/:id/pages/:pageId/generate-evidence',googleGuard,(req,res)=>{
 let project,page,mode,decision,existingText,gscEvidence;
 try{
  project=getProject(req.params.id);page=project.pages.find(x=>x.id===req.params.pageId);
  if(!page)throw Error('Page not found');
  if(project.architectureApproved===false)throw Error('Approve architecture before generating');
  if(!String(page.contentBrief||'').trim())throw Error('Save the Content Intelligence Brief first');
  decision=project.seoDecisions?.[page.id]||null;
  mode=String(req.body?.mode||'').toLowerCase();
  if(!['create','optimize'].includes(mode))throw Error('Select Create or Optimize');
  if(decision?.action?.toLowerCase()==='keep')throw Error('Editorial decision is Keep. Change the decision before generating new content.');
  if(decision?.action?.toLowerCase()==='defer'||decision?.action?.toLowerCase()==='merge')throw Error('Resolve the editorial decision before generating.');
  if(decision?.action&&decision.action.toLowerCase()!==mode)throw Error('Generation mode must match the saved editorial decision');
  if(page.content&&!req.body?.replaceDraft)throw Error('Existing draft detected. Confirm regeneration in Content Studio to preserve the old draft.');
  const originalDraft=String(page.content||'');
  existingText=String(req.body?.existingText||'').trim();
  // Missing existing text is fetched in the background task, not rejected before starting.
  if(existingText.length>35000)throw Error('Existing content must be under 35,000 characters');
  const rows=Array.isArray(req.body?.gscRows)?req.body.gscRows:[];
  gscEvidence=rows.filter(x=>String(x.keyword||'').toLowerCase()===String(page.primaryKeyword||'').toLowerCase()).slice(0,10).map(x=>({keyword:String(x.keyword).slice(0,160),clicks:Number(x.clicks)||0,impressions:Number(x.impressions)||0,position:Number(x.position)||0}));
 }catch(e){return res.status(400).json({error:e.message})}
 const task={id:crypto.randomUUID(),status:'running',step:'Preparing evidence-based draft'};tasks.set(task.id,task);res.status(202).json({id:task.id});
 (async()=>{try{
  if(mode==='optimize'&&existingText.length<100){
   if(String(page.livePageText||'').trim().length>=100){existingText=page.livePageText}
   else{
    task.step='Fetching existing page text';
    const target=decision?.targetUrl||page.targetUrl||page.url;
    if(!target)throw Error('No existing page URL available. Set the target URL in Website Intelligence.');
    try{
     const live=await fetchLivePageText(project.website,target);
     existingText=live.content;
     page.livePageText=live.content;
     page.livePageSource={url:live.url,extractedAt:live.extractedAt,warning:live.warning};
     saveProject(project);
    }catch(e){throw Error('Could not automatically read the existing page: '+e.message+' Paste the original page text into Content Studio and try again.')}
   }
  }
  if(!page.benchmark){task.step='Researching SERP competitors';page.benchmark=await research(page.primaryKeyword);saveProject(project)}
  if(mode==='optimize'&&existingText.length>=100){page.livePageText=existingText;saveProject(project)}
  assertResearch(project,page,{mode,requireBrief:true});
  task.step='Writing from saved brief and evidence';
  const output=await writePage(project,page,{mode,editorialDecision:decision,gscEvidence,existingText});
  // Re-read before saving to prevent accidental overwrite of an editor's concurrent work.
  const latest=getProject(project.id),current=latest.pages.find(x=>x.id===page.id);
  if(!current||String(current.content||'')!==originalDraft)throw Error('Page changed while generating; draft not saved to prevent overwrite');
  if(current.contentBrief!==page.contentBrief)throw Error('Brief changed during generation; draft not saved');
  if(originalDraft){current.previousDrafts=[...(current.previousDrafts||[]),{savedAt:new Date().toISOString(),content:originalDraft,seoTitle:current.seoTitle||'',metaDescription:current.metaDescription||''}].slice(-5)}
  Object.assign(current,{content:output.markdown,seoTitle:output.seoTitle,metaDescription:output.metaDescription,faq:output.faq,
   verificationNotes:output.verificationNotes,quality:output.quality,status:'draft',editorNotes:'',
   generationEvidence:{generatedAt:new Date().toISOString(),mode,briefUsed:true,serpCompetitors:page.benchmark?.analyzed||0,
    gscMatchingRows:gscEvidence.length,brandFactsProvided:!!String(project.brandFacts||'').trim(),existingTextProvided:!!existingText,
    limitations:['SERP benchmark is not verified company information','Generated claims require human review']}});
  saveProject(latest);Object.assign(task,{status:'complete',step:'Draft ready for human review',project:latest,selectedPageId:current.id});
 }catch(e){console.error('Evidence generation failed',e);Object.assign(task,{status:'error',step:'Failed',error:e.message})}})();
});
app.patch('/api/growth/projects/:id', (req,res)=>{try{const p=getProject(req.params.id);const updates=req.body||{};if(typeof updates.brandFacts==='string')p.brandFacts=updates.brandFacts.slice(0,4000);
 if(updates.executionPlan!==undefined){const plan=updates.executionPlan;if(!plan||!Array.isArray(plan.pages)||!Array.isArray(plan.menu)||plan.pages.length>250||plan.menu.length>20)throw Error('Invalid execution plan');const ids=new Set((p.pages||[]).map(x=>x.id));if(plan.pages.some(x=>!ids.has(x.id)||!Number.isInteger(Number(x.week))||Number(x.week)<1||Number(x.week)>52||!['review','keep','optimize','create','merge'].includes(x.action)))throw Error('Invalid page action or schedule');if(plan.menu.some(m=>typeof m.label!=='string'||m.label.length>100||!Array.isArray(m.pageIds)||m.pageIds.some(id=>!ids.has(id))))throw Error('Invalid menu');if(plan.approved&&(plan.pages.some(x=>x.action==='review')||Object.values(plan.pages.reduce((o,x)=>(o[x.week]=(o[x.week]||0)+1,o),{})).some(n=>n>3)))throw Error('Resolve Review actions and weekly capacity before approval');const homepageIds=new Set((p.pages||[]).filter(pg=>{try{const u=new URL(pg.targetUrl||pg.url||'',p.website);return u.hostname.replace(/^www\./,'')===new URL(p.website).hostname.replace(/^www\./,'')&&u.pathname.replace(/\/+/g,'/')==='/'}catch{return false}}).map(pg=>pg.id));p.executionPlan={version:1,weeklyCapacity:3,phase:plan.phase==='expansion'?'expansion':'foundation',approved:plan.approved===true,menu:plan.menu.map(m=>({label:m.label,pageIds:m.pageIds.filter(id=>!homepageIds.has(id))})),pages:plan.pages.map(x=>({id:x.id,week:Number(x.week),action:x.action,done:x.done===true})),updatedAt:new Date().toISOString()};}
 if(Array.isArray(updates.pages)){for(const u of updates.pages){const page=p.pages.find(x=>x.id===u.id);if(page){if(u.contentBrief!==undefined)assertResearch(p,page,{mode:(p.seoDecisions?.[page.id]?.action||page.gapAction)==='optimize'?'optimize':'create'});if(u.status==='approved'&&(!page.content||!page.editorNotes?.trim()))throw Error('Review and edit content; record human editorial sign-off before approval');for(const key of ['title','primaryKeyword','url','status','priority','content','editorNotes','plannedH1','plannedSeoTitle','plannedMetaDescription','gapAction','targetUrl','contentBrief'])if(u[key]!==undefined)page[key]=u[key]}}}res.json(saveProject(p))}catch(e){res.status(400).json({error:e.message})}});
app.post('/api/growth/projects/:id/pages/:pageId/generate',(req,res)=>{
 let p;try{p=getProject(req.params.id);if(!p.pages.some(x=>x.id===req.params.pageId))throw Error('Page not found')}catch(e){return res.status(404).json({error:e.message})}
 const task={id:crypto.randomUUID(),status:'running',step:'Writing full SEO page'};tasks.set(task.id,task);res.status(202).json({id:task.id});
 (async()=>{try{const page=p.pages.find(x=>x.id===req.params.pageId);assertResearch(p,page,{mode:'create',requireBrief:true});const output=await writePage(p,page);page.content=output.markdown;page.seoTitle=output.seoTitle;page.metaDescription=output.metaDescription;page.faq=output.faq;page.verificationNotes=output.verificationNotes;page.quality=output.quality;page.status='draft';saveProject(p);Object.assign(task,{status:'complete',step:'Draft ready',project:p})}catch(e){console.error('Content generation failed',e);Object.assign(task,{status:'error',error:e.message})}})();
});
// Public legal pages, accessible without login or API keys.
const legalDir=join(dirname(fileURLToPath(import.meta.url)),'..','public-legal');
app.get('/privacy',(_req,res)=>res.sendFile(join(legalDir,'privacy.html')));
app.get('/terms',(_req,res)=>res.sendFile(join(legalDir,'terms.html')));
// Railway-only deployment: serve the compiled React application from this Node service.
// Resolve assets relative to the source file, not DATA_DIR (which points to the persistent volume).
const appRoot=join(dirname(fileURLToPath(import.meta.url)),'..');
const frontendDir=join(appRoot,'dist');
app.use(express.static(frontendDir,{index:false}));
app.get(/^(?!\/api(?:\/|$)).*/,(_req,res)=>res.sendFile(join(frontendDir,'index.html')));
const port=Number(process.env.PORT||3001);app.listen(port,'0.0.0.0',()=>console.log(`SEO API listening on ${port}`));
