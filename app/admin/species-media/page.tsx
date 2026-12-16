import SpeciesMediaReview from '@/components/admin/SpeciesMediaReview'
import { requireAdminSession } from '@/lib/admin-guard'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdminSession()
  return <SpeciesMediaReview />
}
