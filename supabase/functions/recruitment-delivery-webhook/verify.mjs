import {createHmac,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
const validB64=s=>typeof s==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(s)&&s.length%4===0;
export function verifyDeliverySignature(raw,headers,secret,now=Date.now()){
 if(typeof secret!=='string'||!secret.startsWith('whsec_')||!validB64(secret.slice(6)))throw Error('Webhook secret unavailable.');
 const key=Buffer.from(secret.slice(6),'base64');
 if(key.length<24)throw Error('Webhook secret unavailable.');
 const id=headers.get('svix-id')||'',ts=headers.get('svix-timestamp')||'',signature=headers.get('svix-signature')||'';
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(id)||!/^\d{1,12}$/.test(ts)||!signature||signature.length>4096||Math.abs(now/1000-Number(ts))>300)return false;
 const digest=createHmac('sha256',key).update(id+'.'+ts+'.').update(raw).digest();
 return signature.split(/\s+/).some(part=>{
  const [version,value,extra]=part.split(',');
  if(version!=='v1'||extra||!validB64(value))return false;
  const received=Buffer.from(value,'base64');
  return received.length===digest.length&&timingSafeEqual(received,digest);
 });
}
export async function boundedBody(req,limit=65536){
 const declared=req.headers.get('content-length');
 if(declared&&(!/^\d+$/.test(declared)||Number(declared)>limit))throw Error('Body exceeds limit.');
 if(!req.body)return new Uint8Array();
 const reader=req.body.getReader();let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('Body exceeds limit.')}chunks.push(value)}}finally{reader.releaseLock()}
 return Buffer.concat(chunks);
}
