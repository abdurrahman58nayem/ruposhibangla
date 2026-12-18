import ObservationsPanel from '@/components/admin/ObservationsPanel'
import { requireAdminSession } from '@/lib/admin-guard'
import { getRepo } from '@/lib/repo'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdminSession()
  return <ObservationsPanel initial={(await getRepo().listObservations?.({ limit: 100 })) || []} />
}
