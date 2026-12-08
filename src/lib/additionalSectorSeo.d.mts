export type AdditionalSector={metaTitle:string;metaDescription:string;eyebrow:string;title:string;accent:string;intro:string;audience:string;points:[string,string][];sections:{title:string;copy:string}[];faq:[string,string][];ctaTitle:string;ctaCopy:string;ctaLabel:string;ctaTo:string;serviceType:string;area:string;image:string;related:[string,string][]};
export const additionalSectors:Partial<Record<string,AdditionalSector>>;
export function additionalSectorSchema(route:string,base?:string):unknown[];
