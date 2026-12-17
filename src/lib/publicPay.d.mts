export interface PublicPayInput {
  salary_min?: number | string | null;
  salary_max?: number | string | null;
  minimum_remuneration_text?: string | null;
  pay_text?: string | null;
  commission_text?: string | null;
  pay_interval?: string | null;
}
export declare function publicSalary(job: PublicPayInput): string;
export declare function publicPay(job: PublicPayInput): string;

export declare function publicDetail(value: unknown): string;
export declare function publicDuties(value: unknown): string[];
export declare function publicEmployment(job: {employment_type?: string | null; description?: string | null}): string;
export declare function jobMetaDescription(job: PublicPayInput & {title?: string; location?: string | null; application_mode?: string | null}): string;
