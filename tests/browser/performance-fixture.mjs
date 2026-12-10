import {createServer} from 'node:http';
const sample=[{id:'bfaa55f4-e1c0-4f5a-a603-6837a94f66cb',title:'Electrical Engineer',location:'Manchester',employment_type:'permanent',application_mode:'apply',salary_min:40000,salary_max:50000,pay_interval:'year',commission_text:null,pay_text:null,slug:'electrical-engineer',created_at:'2026-01-01T00:00:00Z',description:'Permanent electrical engineering opportunity in Manchester.'},{id:'00fa55f4-e1c0-4f5a-a603-6837a94f66cc',title:'Sales Specialist',location:'Leeds',employment_type:'permanent',application_mode:'apply',slug:'sales-specialist',created_at:'2026-01-01T00:00:00Z',description:'Permanent sales opportunity in Leeds.'}];
createServer((req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','authorization, apikey, x-vorlen-public, content-type, x-client-info');res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 res.setHeader('Content-Type','application/json');
 // Use the same deterministic fictional vacancies at build time and runtime, as in a stable production snapshot.
 const url=new URL(req.url,'http://localhost');
 res.end(JSON.stringify(url.pathname==='/rest/v1/jobs'?sample:[]));
}).listen(4175,'127.0.0.1');
