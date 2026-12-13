export interface PublicPayInput {
  salary_min?: number | string | null;
  salary_max?: number | string | null;
  minimum_remuneration_text?: string | null;
  commission_text?: string | null;
  pay_interval?: string | null;
}
export declare function publicSalary(job: PublicPayInput): string;
export declare function publicPay(job: PublicPayInput): string;
