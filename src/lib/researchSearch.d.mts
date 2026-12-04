export type ResearchInput={kind:'hiring';role:string;location:string}|{kind:'contacts';company:string};
export interface SearchResult{title:string;url:string;description:string}
export function buildResearchQuery(input:ResearchInput):string;
export function normaliseSearchResults(payload:unknown):SearchResult[];
