export interface SourcingJob {id:string;title:string;location:string|null;status:string;partner_sourcing_state?:string|null;application_mode:string}
export interface SourcingProvider {provider:string;display_name?:string|null;category:string;status:string}
export const sourcingChannels:string[];
export function sourcingState(job:SourcingJob):'public'|'internal'|'blocked';
export function sourcingPack(job:SourcingJob,channel:string):{url:string;headline:string;message:string;action:string};
export function sourceReadiness(integrations:SourcingProvider[]):{provider:string;name:string;status:string}[];
