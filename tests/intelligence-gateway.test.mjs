import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import handler from '../api/intelligence.mjs';
const names=["discovery-inbox","business-enrichment","campaign-execution","campaign-monitor","campaign-plan","campaign-tracking","contact-research","hiring-discovery","mpc","outreach-draft","prospect-meetings","recruitment-research","talent-sourcing"];
function response(){return {statusCode:0,headers:{},setHeader(k,v){this.headers[k]=v},end(s){this.body=JSON.parse(s)}}}
test('every legacy recruitment endpoint rewrites to the single gateway and has no separate function file',()=>{
 const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
 for(const name of names){
  assert.ok(config.rewrites.some(r=>r.source==='/api/'+name&&r.destination==='/api/intelligence?operation='+name));
  assert.ok(existsSync(new URL('../server/'+name+'.mjs',import.meta.url)));
  assert.ok(!existsSync(new URL('../api/'+name+'.mjs',import.meta.url)));
 }
});
test('gateway rejects unknown and ambiguous operations',async()=>{
 for(const operation of [undefined,'unknown','__proto__',['mpc','campaign-monitor']]){
  const res=response();await handler({query:{operation},method:'POST',headers:{}},res);
  assert.equal(res.statusCode,404);
 }
});
test('every consolidated handler rejects unsupported methods without reaching providers',async()=>{
 for(const operation of names){
  const res=response();await handler({query:{operation},method:'DELETE',headers:{}},res);
  assert.equal(res.statusCode,405,operation);
 }
});
test('scheduled monitor denies unauthenticated requests without touching live services',async()=>{
 const res=response();await handler({query:{operation:'campaign-monitor'},method:'GET',headers:{}},res);
 assert.equal(res.statusCode,401);
});
