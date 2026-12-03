// V3.7 transparent editorial heuristic. Not a search ranking predictor.
export function calculateContentScore(page={}, brandFacts='', confirmed={}) {
 const content=String(page.content||'');
 const clean=content.replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[#*`_]/g,' ');
 const words=clean.trim()?clean.trim().split(/\s+/).length:0;
 const headings=[...content.matchAll(/^\s*(#{1,6})\s+(.+)$/gm)].map(m=>({level:m[1].length,text:m[2]}));
 const lower=clean.toLowerCase(), keyword=String(page.primaryKeyword||'').trim().toLowerCase();
 const title=String(page.seoTitle||''), meta=String(page.metaDescription||'');
 const benchmark=page.benchmark||{};
 const terms=(benchmark.terms||[]).map(t=>String(t.term||t||'').trim().toLowerCase()).filter(t=>t.length>=3).slice(0,20);
 const questions=(benchmark.questions||[]).map(q=>String(q.question||q||'').trim()).filter(Boolean).slice(0,8);
 const matched=terms.filter(t=>lower.includes(t));
 const questionHits=questions.filter(q=>lower.includes(q.toLowerCase()));
 const median=Number(benchmark.medianWordCount)||0;
 const genericTerms=['your trusted','full-service solution','engineered to help','high-quality','world-class','look no further','seamless','elevate your brand','unlock the potential','go-to supplier','tailored to your needs'];
 const genericHits=genericTerms.filter(t=>lower.includes(t));
 const claims=[{key:'MOQ / minimum order',pattern:/\b(minimum order|MOQ|starting at \d+ pairs|\d+\s*(pairs|pieces)\s*minimum)\b/i},{key:'Lead time / delivery',pattern:/\b(\d+\s*[-–]\s*\d+\s*weeks?|\d+\s*days?|fast turnaround|short lead times)\b/i},{key:'Manufacturing location',pattern:/\b(made in europe|manufactured in europe|in.house in europe|made in turkey|manufactured in turkey|in.house in europe)\b/i},{key:'Certifications / guarantees',pattern:/\b(certified|certification|guaranteed|100% sustainable|eco.friendly)\b/i},{key:'Free samples / offers',pattern:/\b(free samples?|free shipping|free design|free consultation)\b/i}];
 const detected=claims.filter(c=>c.pattern.test(clean)).map(c=>c.key);
 const unverified=detected.filter(k=>!confirmed[k]);
 const paragraphs=content.split(/\n\s*\n/).filter(s=>s.trim()&&!/^\s*#/.test(s));
 const longParagraphs=paragraphs.filter(s=>s.split(/\s+/).length>110).length;
 const sentenceLengths=clean.split(/[.!?]+(?:\s|$)/).map(s=>s.trim().split(/\s+/).length).filter(n=>n>3);
 const tooLong=sentenceLengths.filter(n=>n>32).length;
 const hasH1=headings.filter(h=>h.level===1).length===1;
 const hasH2=headings.some(h=>h.level===2);
 const hasLinks=/\[[^\]]+\]\((?:\/|https?:\/\/)[^)]+\)/.test(content);
 const items=[];
 function add(name,weight,points,notes){items.push({name,weight,score:Math.max(0,Math.min(100,Math.round(points))),notes})}
 add('Search intent & relevance',25, keyword?(lower.includes(keyword)?(headings.some(h=>h.text.toLowerCase().includes(keyword))?100:75):30):50,keyword&&!lower.includes(keyword)?'Primary keyword is missing from the text. Include it naturally if it fits the intent.':!keyword?'No primary keyword set.':'Keyword found; review whether the page answers buyer intent.');
 add('Semantic topic coverage',25,terms.length?Math.min(100,Math.round(matched.length/terms.length*85+questionHits.length/Math.max(questions.length,1)*15)):45,terms.length?`${matched.length}/${terms.length} observed competitor terms and ${questionHits.length}/${questions.length} observed questions matched. Avoid keyword stuffing.`:'No competitor term benchmark available; score is provisional.');
 add('Content depth & structure',15,Math.round((hasH1?25:0)+(hasH2?25:0)+(words>=350?20:words/350*20)+(median?Math.min(words/median,1)*30:15)),`${words} words; ${headings.filter(h=>h.level===1).length} H1, ${headings.filter(h=>h.level===2).length} H2; ${median?`competitor median ${median} words (not a target)`:'no competitor length benchmark'}.`);
 add('Readability & humanization',15,Math.max(15,100-genericHits.length*12-longParagraphs*9-tooLong*5),`${genericHits.length} generic phrase types; ${longParagraphs} long paragraphs; ${tooLong} long sentences. These are heuristic checks, not AI detection.`);
 add('Internal linking & metadata',10,Math.round((title.length>=25&&title.length<=65?35:title?20:0)+(meta.length>=70&&meta.length<=165?35:meta?20:0)+(hasLinks?30:0)),`${title.length} title characters; ${meta.length} meta characters; ${hasLinks?'Markdown links detected':'no Markdown links detected (HTML links not counted)'}.`);
 add('Factual credibility',10,detected.length?Math.round(100-(unverified.length/detected.length)*85-(brandFacts.trim()?0:15)):brandFacts.trim()?90:70,detected.length?`${unverified.length}/${detected.length} detected claim categories have not been manually confirmed. Checkbox confirmation is not independent proof.`:'No common claim patterns detected; manual factual review is still required.');
 const score=Math.round(items.reduce((sum,i)=>sum+i.score*i.weight/100,0));
 const recommendations=[];
 if(unverified.length)recommendations.push({priority:'Critical',text:`Verify or remove unsupported claims: ${unverified.join(', ')}.`,category:'Facts'});
 if(genericHits.length)recommendations.push({priority:'High',text:`Rewrite generic expressions: ${genericHits.join(' · ')}. Replace with specific, verified buyer benefits.`,category:'Humanize'});
 if(keyword&&!lower.includes(keyword))recommendations.push({priority:'High',text:'Align the H1 and introduction with the primary search intent, without forcing the keyword.',category:'Intent'});
 if(terms.length&&matched.length/terms.length<0.7)recommendations.push({priority:'High',text:`Review missing relevant competitor topics: ${terms.filter(t=>!matched.includes(t)).slice(0,8).join(', ')}. Only include those appropriate to this page.`,category:'Coverage'});
 if(questions.length&&questionHits.length<questions.length)recommendations.push({priority:'Medium',text:`Consider answering these relevant buyer questions: ${questions.filter(q=>!questionHits.includes(q)).slice(0,3).join(' · ')}`,category:'Questions'});
 if(!hasH1||!hasH2)recommendations.push({priority:'High',text:'Use one clear H1 and descriptive H2 sections.',category:'Structure'});
 if(!hasLinks)recommendations.push({priority:'Medium',text:'Add useful contextual internal links to relevant existing pages.',category:'Links'});
 if(longParagraphs||tooLong)recommendations.push({priority:'Medium',text:'Shorten dense paragraphs and long sentences for readability.',category:'Readability'});
 if(!recommendations.length)recommendations.push({priority:'Review',text:'No major heuristic issues found. Check search intent, originality and every commercial claim manually before publication.',category:'Editorial'});
 return {score,items,recommendations,words,detected,unverified,genericHits,benchmarkAvailable:terms.length>0,readyForPublication:unverified.length===0&&!!brandFacts.trim()&&hasH1};
}
