export interface Signal {id:string;client_id:string;title:string;location?:string|null;source_url:string;source_domain?:string|null;evidence_excerpt?:string|null;status?:string|null;last_verified_at?:string|null;expires_at?:string|null}
export interface Prospect {id:string;company_name:string;status?:string|null;call_status?:string|null;website?:string|null}
export type Stage = 'excluded'|'verified'|'recheck'|'research';
export function safeSource(value:unknown):string|null;
export function classifyOpportunity(client:Prospect,vacancies:Signal[],now?:number):{signals:Signal[];fresh:Signal[];stage:Stage};
export function draftIntroduction(client:Prospect,vacancy:Signal,now?:number):{subject:string;message:string}|null;
