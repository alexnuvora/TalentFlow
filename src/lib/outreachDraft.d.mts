import type {Prospect,Signal} from './recruitmentIntelligence.mjs';
export type Tone='direct'|'consultative'|'concise';
export const tones:Tone[];
export const footer:string;
export interface OutreachContext{company:string;role:string;location:string;tone:Tone;internalTest?:true}
export function outreachContext(client:Prospect,vacancy:Signal,tone:Tone,now?:number):OutreachContext;
export function outreachPrompt(context:OutreachContext):{system:string;user:string};
export function validateOutreach(output:unknown,context:OutreachContext):{subject:string;message:string};
