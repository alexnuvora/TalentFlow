import h0 from '../server/business-enrichment.mjs';
import h1 from '../server/campaign-execution.mjs';
import h2 from '../server/campaign-monitor.mjs';
import h3 from '../server/campaign-plan.mjs';
import h4 from '../server/campaign-tracking.mjs';
import h5 from '../server/contact-research.mjs';
import h6 from '../server/hiring-discovery.mjs';
import h7 from '../server/mpc.mjs';
import h8 from '../server/outreach-draft.mjs';
import h9 from '../server/prospect-meetings.mjs';
import h10 from '../server/recruitment-research.mjs';
import h11 from '../server/talent-sourcing.mjs';
import discoveryInbox from '../server/discovery-inbox.mjs';
const handlers=new Map([['discovery-inbox',discoveryInbox],['business-enrichment',h0],['campaign-execution',h1],['campaign-monitor',h2],['campaign-plan',h3],['campaign-tracking',h4],['contact-research',h5],['hiring-discovery',h6],['mpc',h7],['outreach-draft',h8],['prospect-meetings',h9],['recruitment-research',h10],['talent-sourcing',h11]]);
export default async function handler(req,res){
 const operation=req.query?.operation;
 if(typeof operation!=='string'||!handlers.has(operation)){res.statusCode=404;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');return res.end(JSON.stringify({error:'Unknown intelligence endpoint.'}))}
 return handlers.get(operation)(req,res);
}
