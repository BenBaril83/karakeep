import { TRPCError } from "@trpc/server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";

import { domainCredentialsTable } from "@karakeep/db/schema";
import {
  MAX_DOMAIN_CREDENTIALS_PER_USER,
  zDomainCredentialSchema,
  zNewDomainCredentialSchema,
  zUpdateDomainCredentialSchema,
} from "@karakeep/shared/types/domainCredentials";

import { router, sessionProcedure } from "../index";

// The value is a login secret: it's write-only, and API keys can't touch this.
const publicColumns = {
  id: domainCredentialsTable.id,
  domain: domainCredentialsTable.domain,
  type: domainCredentialsTable.type,
  name: domainCredentialsTable.name,
  createdAt: domainCredentialsTable.createdAt,
};

export const domainCredentialsAppRouter = router({
  list: sessionProcedure
    .output(z.object({ credentials: z.array(zDomainCredentialSchema) }))
    .query(async ({ ctx }) => {
      const credentials = await ctx.db
        .select(publicColumns)
        .from(domainCredentialsTable)
        .where(eq(domainCredentialsTable.userId, ctx.user.id))
        .orderBy(domainCredentialsTable.domain, domainCredentialsTable.name);
      return { credentials };
    }),
  create: sessionProcedure
    .input(zNewDomainCredentialSchema)
    .output(zDomainCredentialSchema)
    .mutation(async ({ input, ctx }) => {
      const [{ total }] = await ctx.db
        .select({ total: count() })
        .from(domainCredentialsTable)
        .where(eq(domainCredentialsTable.userId, ctx.user.id));
      if (total >= MAX_DOMAIN_CREDENTIALS_PER_USER) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Maximum number of entries (${MAX_DOMAIN_CREDENTIALS_PER_USER}) reached`,
        });
      }
      const [created] = await ctx.db
        .insert(domainCredentialsTable)
        .values({ ...input, userId: ctx.user.id })
        .returning(publicColumns);
      return created;
    }),
  update: sessionProcedure
    .input(zUpdateDomainCredentialSchema)
    .output(zDomainCredentialSchema)
    .mutation(async ({ input, ctx }) => {
      const { id, ...changes } = input;
      const [updated] = await ctx.db
        .update(domainCredentialsTable)
        .set(changes)
        .where(
          and(
            eq(domainCredentialsTable.id, id),
            eq(domainCredentialsTable.userId, ctx.user.id),
          ),
        )
        .returning(publicColumns);
      if (!updated) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      return updated;
    }),
  delete: sessionProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const deleted = await ctx.db
        .delete(domainCredentialsTable)
        .where(
          and(
            eq(domainCredentialsTable.id, input.id),
            eq(domainCredentialsTable.userId, ctx.user.id),
          ),
        )
        .returning({ id: domainCredentialsTable.id });
      if (deleted.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
    }),
});
