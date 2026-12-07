export function enquirySubmissionAllowed(origin:string,supabaseUrl:string,development?:boolean):boolean;
export const enquiryPreviewNotice:string;
export function enquiryFailureMessage(data:unknown,error:unknown):Promise<string>;
