import AiQuestionsPanel from '@/components/admin/AiQuestionsPanel'
import { requireAdminSession } from '@/lib/admin-guard'
import { getRepo } from '@/lib/repo'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await requireAdminSession()
  return <AiQuestionsPanel initial={await getRepo().listAiQuestions?.() || []} />
}
