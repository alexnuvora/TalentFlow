import type {Prospect,Signal} from './recruitmentIntelligence.mjs';
export interface CampaignTarget{client:Prospect;vacancy:Signal}
export interface CampaignStep{day:number;date:string;kind:string;subject:string;message:string}
export interface CampaignEntry{client_id:string;vacancy_id:string;company_name:string;role:string;source_url:string;expires_at?:string|null;steps:CampaignStep[]}
export interface CampaignPlan{name:string;start:string;timezone:string;status:'draft_only';entries:CampaignEntry[]}
export const stopReasons:string[];
export function addWorkingDays(date:string,days:number):string;
export function londonDate(now?:number):string;
export function campaignPlan(name:string,start:string,targets:CampaignTarget[],now?:number):CampaignPlan;
export function reviewGate(flags?:{replyReceived?:boolean;optOut?:boolean;deliveryFailure?:boolean;clientExcluded?:boolean;vacancyCurrent?:boolean;complianceConfirmed?:boolean;inboxChecked?:boolean}):{reviewable:boolean;blockers:string[]};
export function planNote(plan:CampaignPlan,entry:CampaignEntry,planId:string):string;
