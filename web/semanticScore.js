// Transparent, user-supplied term benchmark; not NeuronWriter's proprietary algorithm.
export function parseTermList(input) {
  return String(input || '').split(/\r?\n/).map(line => {
    const m=line.trim().match(/^(.*?)\s*(?:\||\t|,)\s*(\d+)\s*(?:-|–|to|,)\s*(\d+)\s*$/i);
    if(m) return {term:m[1].trim(),min:Number(m[2]),max:Number(m[3])};
    const simple=line.trim();return simple?{term:simple,min:1,max:3}:null;
  }).filter(x=>x&&x.term&&x.max>=x.min);
}
export function countTerm(text,term){
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const normalized=String(text||'').toLocaleLowerCase('en');
  const phrase=term.trim().toLocaleLowerCase('en').split(/\s+/).map(escape).join('\\s+');
  if(!phrase)return 0;
  return [...normalized.matchAll(new RegExp('(?<![\\p{L}\\p{N}])'+phrase+'(?![\\p{L}\\p{N}])','gu'))].length;
}
export function semanticReport({content='',title='',description='',keyword='',terms={},targetWords=0}){
 const headings=[...content.matchAll(/^\s*(#{1,6})\s+(.+)$/gm)].map(m=>({level:m[1].length,text:m[2]}));
 const clean=content.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[#*_`]/g,' ');
 const words=clean.trim()?clean.trim().split(/\s+/).length:0;
 const sections={title,description,h1:headings.filter(x=>x.level===1).map(x=>x.text).join(' '),h2:headings.filter(x=>x.level===2).map(x=>x.text).join(' '),article:clean};
 const groups=Object.fromEntries(['title','description','h1','h2','article'].map(k=>[k,(terms[k]||[]).map(t=>({...t,count:countTerm(sections[k],t.term),status:countTerm(sections[k],t.term)<t.min?'missing':countTerm(sections[k],t.term)>t.max?'overused':'good'}))]));
 const all=Object.values(groups).flat(),achieved=all.filter(x=>x.status==='good').length;
 const coverage=all.length?Math.round(achieved/all.length*100):null;
 const hasH1=headings.filter(x=>x.level===1).length===1;
 const structure=Math.round((hasH1?40:0)+(headings.some(x=>x.level===2)?30:0)+(keyword&&countTerm(clean,keyword)?30:0));
 const score=coverage===null?null:Math.round(coverage*.8+structure*.2);
 return {groups,coverage,score,words,headings,structure,hasH1,wordDelta:targetWords?words-targetWords:null,termCount:all.length};
}
