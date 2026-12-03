import { createFileRoute } from '@tanstack/react-router'
import { Queue } from '@/features/cases/queue'
import { queueSearch } from '@/features/cases/queue-search'

export const Route = createFileRoute('/_authenticated/assigned')({
  validateSearch: queueSearch,
  component: () => <Queue path='/assigned' />,
})
