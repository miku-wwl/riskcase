import { z } from 'zod'
import {
  RiskAlertCategory,
  RiskCaseStatus,
  RiskSeverity,
} from '@/generated/riskcase-api'

export const queueSearch = z.object({
  q: z.string().catch('').optional(),
  status: z.enum(RiskCaseStatus).optional().catch(undefined),
  category: z.enum(RiskAlertCategory).optional().catch(undefined),
  severity: z.enum(RiskSeverity).optional().catch(undefined),
  page: z.number().int().positive().catch(1).optional(),
  size: z.number().int().min(10).max(50).catch(10).optional(),
})

export type QueueSearch = z.infer<typeof queueSearch>
