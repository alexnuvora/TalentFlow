import {mkdir,writeFile} from 'node:fs/promises';
import {pushDiscoveryBatches} from './push-discovery-batches.mjs';
import {validateSources,collectHiringFeeds} from '../src/lib/automatedHiringDiscovery.mjs';
if(process.env.VORLEN_HIRING_DISCOVERY_ENABLED!=='true')throw Error('Automated hiring discovery disabled.');
const sources=validateSources(process.env.VORLEN_HIRING_DISCOVERY_SOURCES||'');
const result=await collectHiringFeeds(sources);
const dir='hiring-discovery-output';
await mkdir(dir,{recursive:true});
await writeFile(dir+'/manifest.json',JSON.stringify(result.manifest,null,2)+'\n',{flag:'wx'});
for(let i=0;i<result.batches.length;i++)await writeFile(dir+'/review-'+String(i+1).padStart(3,'0')+'.json',JSON.stringify(result.batches[i],null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({sources:result.manifest.sources.length,records:result.manifest.records,batches:result.manifest.batches,complete:result.manifest.complete,crm_writes:false}));
if(process.env.VORLEN_DISCOVERY_QUEUE_ENABLED==='true'){
 try{
  const receipts=await pushDiscoveryBatches(result,{endpoint:process.env.VORLEN_DISCOVERY_QUEUE_ENDPOINT,secret:process.env.VORLEN_DISCOVERY_QUEUE_SECRET});
  await writeFile(dir+'/queue-receipts.json',JSON.stringify(receipts,null,2)+'\n',{flag:'wx'});
 }catch{console.error('Discovery inbox ingestion failed; preserved review artifacts are available.');process.exitCode=1}
}
if(!result.manifest.complete)process.exitCode=1;
