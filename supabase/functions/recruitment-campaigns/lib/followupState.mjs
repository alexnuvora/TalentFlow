import {terminalDelivery,confirmedDelivery} from './delivery-status.mjs';
import {classifyOpportunity} from './recruitmentIntelligence.mjs';
import {addWorkingDays,londonDate} from './campaignPlan.mjs';
const email=v=>typeof v==='string'?v.trim().toLowerCase():'';
const ids=v=>typeof v==='string'?(v.match(/<[^<>\s]+>/g)||[]):[];
export function linkedReply(outbound,inbound){
 if(!outbound||!inbound||outbound.direction!=='outbound'||inbound.direction!=='inbound'||outbound.company_id!==inbound.company_id)return false;
 const sent=Date.parse(outbound.sent_at),received=Date.parse(inbound.received_at||inbound.sent_at);
 if(!Number.isFinite(sent)||!Number.isFinite(received)||received<sent)return false;
 const messageId=String(outbound.message_id||'').trim();
 if(!messageId||!/^<[^<>\s]+>$/.test(messageId))return false;
 const references=[...ids(inbound.in_reply_to),...ids(inbound.references_header)];
 const sameSender=(outbound.recipients||[]).map(email).includes(email(inbound.sender));
 // A matching reference with a different sender can be a bounce, forwarded reply or alias. Hold for review too.
 return references.includes(messageId)||Boolean(sameSender&&outbound.thread_id&&outbound.thread_id===inbound.thread_id);
}
export function followupState({client,vacancy,outbound,inbound=[],suppressed=false,mailbox,manualStopped=false,providerStatusVerified=false,now=Date.now()}){
 if(manualStopped)return {state:'stopped',reason:'Manual stop'};
 if(suppressed||['do_not_contact','do_not_call','not_interested','wrong_number'].includes(client?.call_status)||['closed','paused'].includes(client?.status))return {state:'stopped',reason:'Client or contact excluded'};
 if(!outbound||outbound.direction!=='outbound'||!Number.isFinite(Date.parse(outbound.sent_at)))return {state:'awaiting_initial',reason:'Link a confirmed outbound message first'};
 if(terminalDelivery(outbound.delivery_status))return {state:'stopped',reason:'Delivery stopped: '+outbound.delivery_status};
 if(!/^<[^<>\s]+>$/.test(String(outbound.message_id||'').trim()))return {state:'awaiting_initial',reason:'Link a confirmed outbound message first'};
 if(inbound.some(m=>linkedReply(outbound,m)))return {state:'stopped',reason:'Linked inbound message; review inbox'};
 if(outbound.provider==='resend'&&(!providerStatusVerified||!confirmedDelivery(outbound.delivery_status)))return {state:'held',reason:'Provider delivery not verified as delivered'};
 if(!mailbox?.is_active||mailbox.last_sync_error||!Number.isFinite(Date.parse(mailbox.last_synced_at))||now-Date.parse(mailbox.last_synced_at)>5*60000||Date.parse(mailbox.last_synced_at)>now)return {state:'held',reason:'Mailbox sync unavailable or stale'};
 if(!client||!vacancy||classifyOpportunity(client,[vacancy],now).stage!=='verified')return {state:'held',reason:'Reverify vacancy evidence'};
 const start=londonDate(Date.parse(outbound.sent_at));
 return {state:'review_only',reason:'No linked response in scanned mailbox; separate compliance and human review required',dates:[addWorkingDays(start,3),addWorkingDays(start,7)]};
}
