export interface ContactResearchInput{name:string;role_title:string;email:string;phone:string;source_url:string;evidence:string;confirmed:boolean}
export interface ReviewedContact{name:string;role_title:string;email:string|null;phone:string|null;source_url:string;evidence:string}
export function reviewContact(input:ContactResearchInput,website:unknown):ReviewedContact;
export function contactResearchNote(record:ReviewedContact):string;
