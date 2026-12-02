import { getSubject } from '~/server/utils/device-auth'
import { countRevokedEntitlements, getActiveEntitlements } from '~/server/utils/entitlement'
import { shortDeviceId } from '~/server/utils/commerce-crypto'

export default defineEventHandler(async (event) => {
  const subject = await getSubject(event)
  if (!subject) {
    return {
      subjectId: null,
      device: null,
      entitlements: [],
      revokedCount: 0
    }
  }

  const [entitlements, revokedCount] = await Promise.all([
    getActiveEntitlements(subject.id),
    countRevokedEntitlements(subject.id)
  ])

  return {
    subjectId: subject.id,
    device: shortDeviceId(subject.id),
    entitlements: entitlements.map(e => ({
      id: e.id,
      scopeMode: e.scopeMode,
      bookCode: e.bookCode,
      title: e.title,
      createdAt: e.createdAt
    })),
    revokedCount
  }
})
