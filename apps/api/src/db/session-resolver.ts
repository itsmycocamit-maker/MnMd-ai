import { and, eq, gt, isNull } from 'drizzle-orm';
import type { SessionActor, SessionResolver } from '../lib/session.js';
import type { AppDatabase } from './client.js';
import { brandMembers, brands, sessions, users } from './schema.js';

export function createDbSessionResolver(db: AppDatabase): SessionResolver {
  return {
    mode: 'session_db',
    async resolve(tokenHash, authTransport): Promise<SessionActor | null> {
      const now = new Date();
      const [row] = await db
        .select({
          sessionId: sessions.id,
          userId: sessions.userId,
          csrfTokenHash: sessions.csrfTokenHash,
          expiresAt: sessions.expiresAt,
          role: users.role,
          email: users.email,
          displayName: users.displayName,
          isActive: users.isActive,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(
          and(
            eq(sessions.tokenHash, tokenHash),
            isNull(sessions.revokedAt),
            gt(sessions.expiresAt, now),
          ),
        )
        .limit(1);

      if (!row || !row.isActive) {
        return null;
      }

      const ownedBrands = await db
        .select({ id: brands.id })
        .from(brands)
        .where(eq(brands.ownerUserId, row.userId));
      const memberBrands = await db
        .select({ brandId: brandMembers.brandId })
        .from(brandMembers)
        .where(eq(brandMembers.userId, row.userId));
      const brandIds = Array.from(
        new Set([...ownedBrands.map((b) => b.id), ...memberBrands.map((m) => m.brandId)]),
      );

      // Best-effort update of last_seen_at without blocking request latency on failure.
      await db
        .update(sessions)
        .set({ lastSeenAt: now })
        .where(eq(sessions.id, row.sessionId))
        .catch(() => undefined);

      return {
        userId: row.userId,
        sessionId: row.sessionId,
        role: row.role,
        email: row.email,
        displayName: row.displayName,
        brandIds,
        csrfTokenHash: row.csrfTokenHash,
        authTransport,
      };
    },
  };
}
