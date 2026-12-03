// Tracking is best-effort after a successful inbox sync, never a mailbox error.
export async function trackingAfterSync(scan,timeoutMs=4000){
 try{return {status:'complete',stopped:await scan(AbortSignal.timeout(timeoutMs))}}
 catch{return {status:'incomplete',warning:'Campaign reply tracking requires review. Inbox synchronization succeeded.'}}
}
export function inboundReceiptFilter(earliest){
 const since=new Date(earliest).toISOString();
 return {or:'(received_at.gte.'+since+',and(received_at.is.null,sent_at.gte.'+since+'))',order:'received_at.desc.nullslast,sent_at.desc'};
}
