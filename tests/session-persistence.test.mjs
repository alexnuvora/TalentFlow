import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {safeWorkspaceRedirect} from '../src/lib/sessionRedirect.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('session restoration keeps safe workspace and OAuth return URLs only',()=>{
 for(const path of ['/dashboard/jobs?filter=open#list','/client/cv/123','/oauth/consent?authorization_id=123','/terms/accept'])assert.equal(safeWorkspaceRedirect(path),path);
 for(const path of [null,'','//evil.test','https://evil.test','/\\evil.test','/login','/dashboard/../login','/forgot-password','/dashboard\n'])assert.equal(safeWorkspaceRedirect(path),'');
});
test('public client uses isolated storage and workspace sessions remain persistent',()=>{
 const s=read('src/lib/supabase.ts');assert.match(s,/persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'vorlen-public-anonymous'/);assert.match(s,/persistSession:true, autoRefreshToken:true, detectSessionInUrl:true/);
});
test('login resumes stored sessions before requesting credentials',()=>{
 const login=read('src/pages/Login.tsx'),app=read('src/components/WorkspaceGates.tsx'),header=read('src/components/MarketingHeader.tsx');
 assert.match(login,/await supabase.auth.getSession\(\)/);assert.match(login,/destination\(data.session.user.id\)/);assert.match(login,/Retry session/);
 assert.match(app,/if\(error\)return <div className="auth"/);assert.match(header,/signedIn\?'My workspace':'Sign in'/);
});
