import { db } from './db';
import { PrivacySettings, Tier, tierFrom } from './privacyRules';

export * from './privacyRules';

// All privacy decisions go through this file. The API connects to Postgres as
// the table owner, so row-level security does NOT protect these reads.

/** Tier of `viewerId` relative to each owner, in 3 queries regardless of count. */
export async function getTiers(ownerIds: string[], viewerId: string): Promise<Map<string, Tier>> {
  const others = ownerIds.filter((id) => id !== viewerId);
  const [viewerFollows, followsViewer, closeOf] = others.length
    ? await Promise.all([
        db.friendship.findMany({ where: { followerId: viewerId, followingId: { in: others } }, select: { followingId: true } }),
        db.friendship.findMany({ where: { followingId: viewerId, followerId: { in: others } }, select: { followerId: true } }),
        db.closeFriend.findMany({ where: { friendId: viewerId, ownerId: { in: others } }, select: { ownerId: true } }),
      ])
    : [[], [], []];

  const a = new Set(viewerFollows.map((r) => r.followingId));
  const b = new Set(followsViewer.map((r) => r.followerId));
  const c = new Set(closeOf.map((r) => r.ownerId));

  const result = new Map<string, Tier>();
  for (const id of ownerIds) {
    result.set(
      id,
      tierFrom({
        isSelf: id === viewerId,
        viewerFollowsOwner: a.has(id),
        ownerFollowsViewer: b.has(id),
        ownerListsViewerAsClose: c.has(id),
      }),
    );
  }
  return result;
}

export async function getTier(ownerId: string, viewerId: string): Promise<Tier> {
  return (await getTiers([ownerId], viewerId)).get(ownerId)!;
}

export async function getPrivacyMap(userIds: string[]): Promise<Map<string, PrivacySettings>> {
  const rows = await db.userPrivacy.findMany({ where: { userId: { in: userIds } } });
  const map = new Map<string, PrivacySettings>();
  for (const r of rows) map.set(r.userId, r);
  return map;
}
