import { createFileRoute } from '@tanstack/react-router'
import { CaseDetailPage } from '@/features/cases/case-workspace'

export const Route = createFileRoute('/_authenticated/cases/$caseId')({
  component: CaseDetailPage,
})
