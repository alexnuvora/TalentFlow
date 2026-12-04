import {validateBoardSearchConfig,collectBoardCandidates,validateBoardBatch} from '../src/lib/boardDiscovery.mjs';
if(process.env.VORLEN_BOARD_DISCOVERY_ENABLED!=='true')throw Error('Board discovery disabled.');
const config=validateBoardSearchConfig(process.env.VORLEN_BOARD_DISCOVERY_CONFIG||'');
const key=process.env.BRAVE_SEARCH_API_KEY,secret=process.env.VORLEN_BOARD_DISCOVERY_SECRET,endpoint=process.env.VORLEN_DISCOVERY_QUEUE_ENDPOINT;
if(!key||typeof secret!=='string'||secret.length<32||!['https://vorlen.co.uk/api/discovery-inbox','https://www.vorlen.co.uk/api/discovery-inbox'].includes(endpoint))throw Error('Board discovery configuration incomplete.');
const result=await collectBoardCandidates(config,{key});
let changed=0;
for(let i=0;i<result.candidates.length;i+=100){
 const batch=validateBoardBatch({observed_at:result.observed_at,records:result.candidates.slice(i,i+100)});
 const r=await fetch(endpoint,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},body:JSON.stringify({action:'ingest-boards',...batch}),signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Board candidate queue unavailable.');
 const receipt=await r.json();
 if(receipt.observations!==batch.records.length||!Number.isInteger(receipt.changed)||receipt.changed<0||receipt.changed>batch.records.length||receipt.verified!==false||receipt.outreach!==false)throw Error('Invalid queue receipt.');
 changed+=receipt.changed;
}
console.log(JSON.stringify({queries:result.queries.length,complete:result.complete,candidates:result.candidates.length,changed,verified:false,outreach:false}));
if(!result.complete)process.exitCode=1;
