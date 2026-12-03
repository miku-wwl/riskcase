import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TabsContent } from '@/components/ui/tabs'
import { useLocale } from '@/features/locale/locale-provider'
import type { RiskCaseView } from '@/generated/riskcase-api'
import { dispositionLabels } from './case-copy'
import { formatDate } from './format'

export function CaseAudit({ current }: { current: RiskCaseView }) {
  const { t, locale } = useLocale()
  return (
    <TabsContent value='audit' className='space-y-3'>
      <Card>
        <CardHeader className='pb-3'>
          <CardTitle className='text-sm'>{t('案件审计时间线')}</CardTitle>
          <p className='text-xs text-muted-foreground'>
            {t(
              '每个版本对应一次持久化业务变化；事件与案件更新在同一事务内写入。'
            )}
          </p>
        </CardHeader>
        <CardContent className='pt-0'>
          <ol className='space-y-0'>
            {[...current.auditHistory].reverse().map((event, index) => (
              <li
                key={`${event.version}-${event.operation}`}
                className='relative flex gap-4 pb-5 last:pb-0'
              >
                <div className='relative flex w-5 shrink-0 justify-center'>
                  <span className='z-10 mt-1 size-2.5 rounded-full border-2 border-primary bg-card' />
                  {index < current.auditHistory.length - 1 && (
                    <span className='absolute top-4 h-full w-px bg-border' />
                  )}
                </div>
                <div className='min-w-0 flex-1'>
                  <div className='flex flex-wrap items-center justify-between gap-2'>
                    <div className='font-medium'>
                      {t(auditLabel(event.operation))}
                    </div>
                    <span className='font-mono text-[10px] text-muted-foreground'>
                      {t('版本')} {event.version}
                    </span>
                  </div>
                  <div className='mt-1 text-xs text-muted-foreground'>
                    {formatDate(event.occurredAt, locale)} ·{' '}
                    {event.actorId.startsWith('upstream:')
                      ? event.actorId
                      : t('操作人 {actor}', {
                          actor: event.actorId.slice(0, 8),
                        })}
                  </div>
                  {event.operation === 'InvestigationResumed' && (
                    <p
                      className='mt-2 rounded-md border bg-muted/55 p-3 text-sm leading-6 whitespace-pre-wrap'
                      data-testid='return-audit-reason'
                    >
                      {t(returnReason(event.detailsJson))}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      {current.decisions.length > 0 && (
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='text-sm'>{t('最终处置')}</CardTitle>
          </CardHeader>
          <CardContent className='space-y-3'>
            {current.decisions.map((decision) => (
              <div
                key={decision.id}
                className='rounded-md border border-border bg-muted/60 p-4'
              >
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <span className='font-semibold text-foreground'>
                    {t(
                      dispositionLabels[decision.disposition] ??
                        decision.disposition
                    )}
                  </span>
                  <span className='text-xs text-muted-foreground'>
                    {formatDate(decision.decidedAt, locale)}
                  </span>
                </div>
                <p className='mt-2 text-sm leading-6 text-foreground'>
                  {decision.rationale}
                </p>
                <p className='mt-2 text-[11px] text-muted-foreground'>
                  {t('独立复核 · 版本')} {decision.caseVersion}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </TabsContent>
  )
}

function auditLabel(operation: string) {
  return (
    (
      {
        AlertIngested: '上游告警已接收',
        AnalystAssigned: '案件负责人已更新',
        InvestigationStarted: '调查已开始',
        NoteAdded: '调查笔记已保存',
        RelationshipRecorded: '实体关系已记录',
        AssessmentRecorded: '风险评估已保存',
        ReviewRequested: '案件已提交复核',
        InvestigationResumed: '案件已退回调查',
        DispositionRecorded: '独立处置已记录',
      } as Record<string, string>
    )[operation] ?? operation
  )
}

function returnReason(details: string) {
  try {
    const value = JSON.parse(details)
    if (typeof value.Reason === 'string' && value.Reason.trim())
      return value.Reason
  } catch {
    /* Older audit details may not carry a reason. */
  }
  return '历史退回记录未保存原因。'
}
