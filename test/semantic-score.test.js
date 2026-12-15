import test from 'node:test';import assert from 'node:assert/strict';
import {parseTermList,countTerm,semanticReport} from '../web/semanticScore.js';
test('parse term ranges and bare terms',()=>assert.deepEqual(parseTermList('sock manufacturer | 1-3\nprivate label'),[{term:'sock manufacturer',min:1,max:3},{term:'private label',min:1,max:3}]));
test('count phrases without partial matches',()=>{assert.equal(countTerm('Sock manufacturer. Sock manufacturers; sock manufacturer','sock manufacturer'),2);assert.equal(countTerm('private   label private label','private label'),2)});
test('live report scores headings and sections',()=>{const r=semanticReport({content:'# Socks manufacturer turkey\n\n## Production\n\nWe are a socks manufacturer turkey.',keyword:'socks manufacturer turkey',terms:{h1:parseTermList('socks manufacturer turkey | 1-1'),article:parseTermList('socks manufacturer turkey | 1-3')}});assert.equal(r.hasH1,true);assert.equal(r.coverage,100);assert.equal(r.score,100)});
test('no competitor terms means no invented score',()=>assert.equal(semanticReport({content:'# Example'}).score,null));
