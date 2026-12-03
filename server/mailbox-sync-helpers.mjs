// Never advance past unprocessed UIDs or link unrelated mail by subject alone.
export function nextMailboxBatch(search,last=0,limit=100){
 const all=[...new Set(String(search||'').trim().split(/\s+/).map(Number).filter(n=>Number.isSafeInteger(n)&&n>last))].sort((a,b)=>a-b);
 return {uids:all.slice(0,limit),pending:all.length>limit};
}
export function replyReferences(inReplyTo,references){
 const ids=v=>typeof v==='string'?(v.match(/<[^<>\s]+>/g)||[]):[];
 return [...new Set([...ids(inReplyTo),...ids(references).reverse()])].slice(0,20);
}
