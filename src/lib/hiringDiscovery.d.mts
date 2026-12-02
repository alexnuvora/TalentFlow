export interface Discovery {company_name:string;title:string;location:string;source_url:string;evidence_excerpt:string}
export function normaliseCompany(value:unknown):string;
export function parseDiscovery(text:string):{results:Discovery[];issues:string[]};
export function searchLink(role:string,location:string):string;
