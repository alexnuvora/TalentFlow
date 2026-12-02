import test from 'node:test';
import assert from 'node:assert/strict';
import {requireManager} from '../src/lib/intelligenceAuth.mjs';
const id='00000000-0000-0000-0000-000000000001',company='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003';
const req={headers:{authorization:'Bearer test-token'}};
const options={url:'https://example.invalid',anon:'test-anon'};
const result=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
function mock({user={id},profiles=[{id,company_id:company,role:'manager'}],gate=true,workspace=company,authStatus=200}={}){
 const calls=[];
 const fetcher=async(url,opt)=>{calls.push({url,opt});if(url.endsWith('/auth/v1/user'))return result(user,authStatus);if(url.includes('/profiles?'))return result(profiles);if(url.endsWith('/rpc/is_manager'))return result(gate);if(url.endsWith('/rpc/current_company_id'))return result(workspace);throw Error('unexpected request')};
 return {fetcher,calls};
}
test('manager receives only verified user, tenant and token context',async()=>{
 const m=mock(),auth=await requireManager(req,{...options,fetcher:m.fetcher});
 assert.equal(auth.profile.company_id,company);assert.equal(auth.user.id,id);
 assert.equal(m.calls.length,4);
 assert.ok(m.calls.every(c=>c.opt.headers.authorization==='Bearer test-token'&&c.opt.headers.apikey==='test-anon'&&c.opt.redirect==='error'));
});
test('anonymous, missing and invalid sessions fail before profile access',async()=>{
 const m=mock();
 assert.equal((await requireManager({headers:{}},{...options,fetcher:m.fetcher})).status,401);
 assert.equal(m.calls.length,0);
 const anon=mock({user:{id,is_anonymous:true}});
 assert.equal((await requireManager(req,{...options,fetcher:anon.fetcher})).status,401);
 assert.equal(anon.calls.length,1);
 const invalid=mock({authStatus:401});
 assert.equal((await requireManager(req,{...options,fetcher:invalid.fetcher})).status,401);
});
test('nonmanagers, forged profiles, duplicates and tenant changes fail closed',async()=>{
 for(const profiles of [[{id,company_id:company,role:'recruiter'}],[{id,company_id:company,role:'partner'}],[{id,company_id:company,role:'viewer'}],[{id:other,company_id:company,role:'owner'}],[],[{id,company_id:company,role:'owner'},{id,company_id:company,role:'owner'}]]){
  const m=mock({profiles});assert.equal((await requireManager(req,{...options,fetcher:m.fetcher})).status,403);
 }
 for(const changes of [{gate:false},{workspace:other}]){
  const m=mock(changes);assert.equal((await requireManager(req,{...options,fetcher:m.fetcher})).status,403);
 }
});
test('missing configuration and transport errors do not grant access',async()=>{
 assert.equal((await requireManager(req,{...options,anon:''})).status,503);
 assert.equal((await requireManager(req,{...options,fetcher:async()=>{throw Error('offline')}})).status,503);
});
