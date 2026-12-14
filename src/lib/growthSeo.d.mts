export type GrowthPage={metaTitle:string;metaDescription:string;eyebrow:string;title:string;accent:string;intro:string;audience:string;points:[string,string][];sections:{title:string;copy:string}[];faq:[string,string][];ctaTitle:string;ctaCopy:string;ctaLabel:string;ctaTo:string;related:[string,string][];sources:[string,string][];serviceType?:string;area?:string};
export const growthPages:Partial<Record<string,GrowthPage>>;
export const growthLinks:[string,string][];
export function growthSchema(route:string,base?:string):unknown[]|undefined;
