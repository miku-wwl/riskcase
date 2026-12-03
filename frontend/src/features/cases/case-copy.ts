import type { RiskCaseStatus, RiskSeverity } from '@/generated/riskcase-api'

export const severityLabels: Record<RiskSeverity, string> = {
  low: '低',
  medium: '中',
  high: '高',
  critical: '紧急',
}
export const statusLabels: Record<RiskCaseStatus, string> = {
  new: '新告警',
  investigating: '调查中',
  reviewing: '待复核',
  resolved: '已结案',
}
export const categoryLabels = {
  transactionRisk: '交易风险',
  fraud: '欺诈风险',
  amlIndicator: '反洗钱线索',
}
export const dispositionLabels: Record<string, string> = {
  escalate: '升级调查',
  monitor: '继续监测',
  closeFalsePositive: '误报结案',
  referForAmlReview: '转交 AML 复核',
}
