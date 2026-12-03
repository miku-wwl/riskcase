import { Badge } from '@/components/ui/badge'
import { RiskCaseStatus, RiskSeverity } from '@/generated/riskcase-api'
import { useLocale } from '@/features/locale/locale-provider'

import { severityLabels, statusLabels } from './case-copy'

export function SeverityBadge({ severity }: { severity: RiskSeverity }) {
  const { t } = useLocale()
  const variant =
    severity === RiskSeverity.Critical
      ? 'destructive'
      : severity === RiskSeverity.High
        ? 'default'
        : 'secondary'
  return (
    <Badge variant={variant}>
      <span className='size-1.5 rounded-full bg-current' />
      {t(severityLabels[severity] ?? severity)}
    </Badge>
  )
}

export function StatusBadge({ status }: { status: RiskCaseStatus }) {
  const { t } = useLocale()
  return (
    <Badge
      variant={status === RiskCaseStatus.Reviewing ? 'secondary' : 'outline'}
    >
      {t(statusLabels[status] ?? status)}
    </Badge>
  )
}
