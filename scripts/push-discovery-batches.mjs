import {validateDiscoveryBatch} from '../src/lib/discoveryInbox.mjs';
export async function pushDiscoveryBatches(result,{endpoint,secret,fetcher=fetch}){
 if(endpoint!=='https://vorlen.co.uk/api/discovery-inbox'&&endpoint!=='https://www.vorlen.co.uk/api/discovery-inbox')throw Error('Queue endpoint must be the configured Vorlen production host.');
 if(typeof secret!=='string'||secret.length<32)throw Error('Queue collector secret missing.');
 const receipts=[];
 for(const records of result.batches){
  const batch=validateDiscoveryBatch({observed_at:result.manifest.finished_at,records});
  const r=await fetcher(endpoint,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},body:JSON.stringify({action:'ingest',...batch}),signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('Discovery inbox ingestion failed; use saved artifacts to reconcile.');
  const receipt=await r.json();
  if(receipt.observations!==records.length||!Number.isInteger(receipt.changed)||receipt.changed<0||receipt.changed>records.length||receipt.verified!==false||receipt.outreach!==false)throw Error('Invalid queue receipt.');
  receipts.push(receipt);
 }
 return receipts;
}
