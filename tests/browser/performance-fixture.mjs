import {createServer} from 'node:http';
const sample=[{id:'bfaa55f4-e1c0-4f5a-a603-6837a94f66cb',title:'Electrical Engineer',location:'Manchester',employment_type:'permanent',application_mode:'apply',salary_min:40000,salary_max:50000,pay_interval:'year',commission_text:null,pay_text:null},{id:'00fa55f4-e1c0-4f5a-a603-6837a94f66cc',title:'Sales Specialist',location:'Leeds',employment_type:'permanent',application_mode:'apply'}];
createServer((req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','authorization, apikey, x-vorlen-public, content-type, x-client-info');res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 res.setHeader('Content-Type','application/json');
 // Use no real candidate or employer information. SEO build receives an empty vacancy list; runtime gets a realistic two-card fixture.
 const url=new URL(req.url,'http://localhost');const fields=url.searchParams.get('select')||'';
 res.end(JSON.stringify(url.pathname==='/rest/v1/jobs'&&!fields.includes('description')?sample:[]));
}).listen(4175,'127.0.0.1');
