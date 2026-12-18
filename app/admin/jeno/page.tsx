import JenoList from '@/components/admin/JenoList'
import { requireAdminSession } from '@/lib/admin-guard'
import { getRepo } from '@/lib/repo'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdminSession()
  return <JenoList initial={await getRepo().listJeno()} />
}
