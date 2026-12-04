// Tracking is best-effort after a successful inbox sync, never a mailbox error.
export async function trackingAfterSync(scan,timeoutMs=4000){
 try{return {status:'complete',stopped:await scan(AbortSignal.timeout(timeoutMs))}}
 catch{return {status:'incomplete',warning:'Campaign reply tracking requires review. Inbox synchronization succeeded.'}}
}
export function inboundReceiptFilter(earliest){
 const since=new Date(earliest).toISOString();
 return {or:'(received_at.gte.'+since+',and(received_at.is.null,sent_at.gte.'+since+'))',order:'received_at.desc.nullslast,sent_at.desc'};
}

// Read bounded, ordered pages so completed campaign history does not consume the active-link limit.
export async function readTrackingHistory(rest,tenant){
 const rows=[];
 for(let offset=0;offset<10000;offset+=1000){
  const page=await rest('client_contact_notes',{...tenant,note_type:'eq.campaign_tracking',source:'eq.recruitment_intelligence',select:'company_id,client_id,note',order:'id.asc',limit:'1000',offset:String(offset)});
  if(!Array.isArray(page))throw Error('Tracking history unavailable.');
  rows.push(...page);
  if(page.length<1000)return rows;
 }
 throw Error('Tracking history exceeds scan capacity.');
}
