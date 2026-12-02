import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import * as cheerio from 'cheerio';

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
