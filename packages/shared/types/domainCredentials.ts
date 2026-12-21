import { z } from "zod";

export const MAX_DOMAIN_CREDENTIALS_PER_USER = 50;

export const zDomainCredentialTypeSchema = z.enum(["cookie", "header"]);
export type ZDomainCredentialType = z.infer<typeof zDomainCredentialTypeSchema>;

// A full domain such as "tiktok.com". It also covers its subdomains.
const zDomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(253)
  .regex(
    /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$/,
    "Enter a domain such as tiktok.com",
  );
// RFC 7230 token characters. Rules out whitespace, colons and newlines, which
// would otherwise allow header injection.
const zNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/, "Invalid name");
const zValueSchema = z
  .string()
  .max(4096)
  .regex(/^[^\r\n\t]+$/, "Invalid value");

export const zDomainCredentialSchema = z.object({
  id: z.string(),
  domain: z.string(),
  type: zDomainCredentialTypeSchema,
  name: z.string(),
  createdAt: z.date(),
});
export type ZDomainCredential = z.infer<typeof zDomainCredentialSchema>;

export const zNewDomainCredentialSchema = z.object({
  domain: zDomainSchema,
  type: zDomainCredentialTypeSchema,
  name: zNameSchema,
  value: zValueSchema,
});

export const zUpdateDomainCredentialSchema = z.object({
  id: z.string(),
  domain: zDomainSchema.optional(),
  type: zDomainCredentialTypeSchema.optional(),
  name: zNameSchema.optional(),
  value: zValueSchema.optional(),
});

/** What a worker needs to send. Never returned to clients. */
export interface ResolvedDomainCredential {
  domain: string;
  type: ZDomainCredentialType;
  name: string;
  value: string;
}
