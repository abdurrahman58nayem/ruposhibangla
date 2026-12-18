import ReportsList from '@/components/admin/ReportsList'
import { requireAdminSession } from '@/lib/admin-guard'
import { getRepo } from '@/lib/repo'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdminSession()
  return <ReportsList initial={(await getRepo().listReports?.()) || []} />
}
