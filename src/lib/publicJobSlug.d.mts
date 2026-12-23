export interface PublicJobSlugInput {
  id?: string | null;
  title?: string | null;
  location?: string | null;
}
export declare function publicJobSlug(job: PublicJobSlugInput): string;
export declare function publicJobLocation(location?: string | null): string;

export interface PublicJobPlace {
  '@type': 'Place';
  address: {'@type': 'PostalAddress'; addressLocality?: string; addressRegion?: string; addressCountry: 'GB'};
}
export declare function publicJobStructuredLocation(location?: string | null): PublicJobPlace | PublicJobPlace[] | undefined;
