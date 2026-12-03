import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import * as cheerio from 'cheerio';
import {JSDOM} from 'jsdom';
import {Readability} from '@mozilla/readability';

function publicAddress(address){
 if(address.includes(':')){const a=address.toLowerCase();return !(a==='::1'||a==='::'||a.startsWith('fc')||a.startsWith('fd')||a.startsWith('fe8')||a.startsWith('fe9')||a.startsWith('fea')||a.startsWith('feb')||a.startsWith('::ffff:'));}
 const n=address.split('.').map(Number);
 return !(n[0]===0||n[0]===10||n[0]===127||n[0]>=224||n[0]===169&&n[1]===254||n[0]===172&&n[1]>=16&&n[1]<=31||n[0]===192&&n[1]===168||n[0]===100&&n[1]>=64&&n[1]<=127||n[0]===192&&n[1]===0||n[0]===198&&[18,19].includes(n[1]));
}
async function validateHost(host){
 if(!host||host==='localhost'||host.endsWith('.local')||host.endsWith('.internal')||isIP(host))throw Error('Only public website hostnames are supported');
 const addresses=await lookup(host,{all:true});if(!addresses.length||addresses.some(a=>!publicAddress(a.address)))throw Error('Website resolves to a private or restricted address');
}
function canonical(url){const u=new URL(url);u.hash='';u.search='';u.pathname=u.pathname.replace(/\/{2,}/g,'/');return u.href;}
export async function crawlSite(website,{limit=30}={}){
 const start=new URL(website);if(start.protocol!=='https:')throw Error('HTTPS website required');if(start.port&&start.port!=='443')throw Error('Custom ports not supported');
 const host=start.hostname.toLowerCase();await validateHost(host);
 const queue=[canonical(start.href)],seen=new Set(),pages=[],errors=[];
 while(queue.length&&pages.length<limit&&seen.size<limit*3){
  const url=queue.shift();if(seen.has(url))continue;seen.add(url);
  try{
   await validateHost(host);
   const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{'user-agent':'SEOContentEngineSiteAudit/1.0','accept':'text/html'}});
   if(response.status>=300&&response.status<400){const location=response.headers.get('location');if(location){const next=new URL(location,url);if(next.protocol==='https:'&&next.hostname.toLowerCase()===host&&!next.port)queue.push(canonical(next.href));}continue;}
   if(!response.ok)throw Error('HTTP '+response.status);
   if(!(response.headers.get('content-type')||'').includes('text/html'))continue;
   const length=Number(response.headers.get('content-length')||0);if(length>2_000_000)throw Error('HTML too large');
   const html=await response.text();if(html.length>2_000_000)throw Error('HTML too large');
   const $=cheerio.load(html);$('script,style,noscript').remove();
   const links=new Set();$('a[href]').each((_,el)=>{try{const u=new URL($(el).attr('href'),url);if(u.protocol==='https:'&&u.hostname.toLowerCase()===host&&!u.port&&!/\.(pdf|jpg|jpeg|png|gif|webp|svg|zip|xml|mp4|css|js)$/i.test(u.pathname)){const clean=canonical(u.href);links.add(clean);if(!seen.has(clean)&&!queue.includes(clean)&&queue.length<limit*4)queue.push(clean)}}catch{}});
   pages.push({url,title:$('title').first().text().trim().slice(0,200),h1:$('h1').map((_,el)=>$(el).text().trim()).get().filter(Boolean).slice(0,5),metaDescription:($('meta[name="description"]').attr('content')||'').trim().slice(0,400),canonical:$('link[rel="canonical"]').attr('href')||'',robots:$('meta[name="robots"]').attr('content')||'',internalLinks:links.size});
  }catch(e){errors.push({url,error:e.message.slice(0,160)})}
 }
 return {website:start.origin,scannedAt:new Date().toISOString(),pages,errors,limit,partial:queue.length>0||errors.length>0,note:'Bounded HTML link crawl, not a complete crawl or Google index coverage report. Robots directives are reported, not enforced; run only on sites you are authorized to audit.'};
}

// Bounded same-host sitemap discovery. This is URL inventory, not index verification.
export async function discoverSitemap(website){
 const start=new URL(website);if(start.protocol!=='https:'||(start.port&&start.port!=='443'))throw Error('HTTPS website required');
 const host=start.hostname.toLowerCase();await validateHost(host);
 const queue=[new URL('/sitemap.xml',start.origin).href,new URL('/sitemap_index.xml',start.origin).href];
 const visited=new Set(),urls=new Set(),errors=[];
 while(queue.length&&visited.size<6&&urls.size<500){
  const url=queue.shift();if(visited.has(url))continue;visited.add(url);
  try{
   await validateHost(host);
   const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(8000),headers:{'user-agent':'SEOContentEngineSiteAudit/1.0','accept':'application/xml,text/xml'}});
   if(!response.ok)throw Error('HTTP '+response.status);
   const ct=response.headers.get('content-type')||'';
   if(!/xml|text\/plain/i.test(ct))throw Error('Not XML');
   if(Number(response.headers.get('content-length')||0)>1_000_000)throw Error('Sitemap too large');
   const body=await response.text();if(body.length>1_000_000)throw Error('Sitemap too large');
   const $=cheerio.load(body,{xmlMode:true});
   $('sitemap > loc').each((_,e)=>{try{const u=new URL($(e).text().trim());if(u.protocol==='https:'&&u.hostname.toLowerCase()===host&&!u.port&&queue.length<12)queue.push(u.href)}catch{}});
   $('url > loc').each((_,e)=>{try{const u=new URL($(e).text().trim());if(u.protocol==='https:'&&u.hostname.toLowerCase()===host&&!u.port&&urls.size<500)urls.add(canonical(u.href))}catch{}});
  }catch(e){errors.push({url,error:String(e.message).slice(0,120)})}
 }
 return {urls:[...urls],sitemapsChecked:[...visited],errors,limited:urls.size>=500||queue.length>0,note:'Sitemap URLs are declarations, not proof of page existence or Google indexing.'};
}

// Read-only, bounded text extraction for a page on the configured website.
export async function fetchLivePageText(website,pageUrl){
 const site=new URL(website);const url=new URL(pageUrl,site.origin);
 if(site.protocol!=='https:'||url.protocol!=='https:'||url.hostname.toLowerCase()!==site.hostname.toLowerCase()||url.port)throw Error('Page must use HTTPS on the project website hostname');
 await validateHost(url.hostname);
 // Follow only a small number of HTTPS redirects on the exact project hostname.
 // Each hop is validated; never allow cross-host or private-network redirect targets.
 let current=url.href;let response;const redirects=[];
 for(let hop=0;hop<=4;hop++){
  const target=new URL(current);
  if(target.protocol!=='https:'||target.hostname.toLowerCase()!==site.hostname.toLowerCase()||(target.port&&target.port!=='443'))throw Error('Redirect left the permitted project hostname');
  await validateHost(target.hostname);
  response=await fetch(target.href,{redirect:'manual',signal:AbortSignal.timeout(10000),headers:{'user-agent':'SEOContentEngineSiteAudit/1.0','accept':'text/html'}});
  if(response.status>=300&&response.status<400){
   const location=response.headers.get('location');if(!location)throw Error('HTTP '+response.status+' without Location');
   if(hop===4)throw Error('Too many page redirects');
   current=new URL(location,target.href).href;redirects.push(current);continue;
  }
  break;
 }
 if(!response.ok)throw Error('Page HTTP '+response.status);
 if(!String(response.headers.get('content-type')||'').includes('text/html'))throw Error('Not an HTML page');
 if(Number(response.headers.get('content-length')||0)>1000000)throw Error('HTML too large');
 const html=await response.text();if(html.length>1000000)throw Error('HTML too large');
 const $=cheerio.load(html);
 // Extract from the actual content container first. Many commercial sites have no
 // <main> and use WordPress/Elementor sections, so body.text() is unreliable.
 const selectors=['main','article','[itemprop="articleBody"]','.entry-content','.page-content','.elementor-location-single','.elementor-widget-theme-post-content','.site-main','#content','.content-area','.elementor'];
 const cleanText=node=>{
  const clone=node.clone();clone.find('script,style,noscript,svg,nav,footer,header,form,aside,[aria-hidden="true"],.menu,.navigation,.cookie-banner,.cookie-notice,.breadcrumbs').remove();
  return clone.text().replace(/\s+/g,' ').trim();
 };
 let content='';let extraction='container';
 for(const selector of selectors){
  const matches=$(selector);if(!matches.length)continue;
  const candidates=matches.toArray().slice(0,20).map(el=>cleanText($(el)));
  const best=candidates.sort((a,b)=>b.length-a.length)[0]||'';
  if(best.length>=100){content=best;break}
 }
 if(content.length<100){
  try{
   const dom=new JSDOM(html,{url:current});
   const article=new Readability(dom.window.document).parse();
   const readable=article?.textContent?.replace(/\s+/g,' ').trim()||'';
   if(readable.length>=100){content=readable;extraction='readability'}
   dom.window.close();
  }catch{}
 }
 if(content.length<100){
  // Final fallback for homepages and builder-generated landing pages.
  const body=cleanText($('body'));
  if(body.length>=100){content=body;extraction='body fallback'}
 }
 if(content.length<100)throw Error('Less than 100 characters of readable content found. The page may be JavaScript-rendered or blocked; manual text is needed.');
 content=content.slice(0,35000);
 return {url:current,redirects,content,characters:content.length,extraction,extractedAt:new Date().toISOString(),warning:'Automated text extraction may omit JavaScript-rendered content and may include navigation. Review before optimization.'};
}
