import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TabsContent } from '@/components/ui/tabs'
import { useLocale } from '@/features/locale/locale-provider'
import type { RiskCaseView } from '@/generated/riskcase-api'
import { BadgeCheck, Banknote, ShieldAlert, UserRound } from 'lucide-react'
import { SeverityBadge } from './case-labels'
import { formatDate, formatMoney } from './format'

export function CaseFacts({ current }: { current: RiskCaseView }) {
  const { t, locale } = useLocale()
  return (
    <TabsContent value='facts' className='space-y-4'>
      <div className='grid gap-4 md:grid-cols-2'>
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='flex items-center gap-2 text-sm'>
              <UserRound className='size-4 text-muted-foreground' />
              {t('客户资料')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className='grid grid-cols-2 gap-y-3 text-sm'>
              <Fact
                label={t('客户名称')}
                value={current.customer.displayName}
              />
              <Fact
                label={t('客户编号')}
                value={current.customer.customerNumber}
              />
              <Fact label={t('客户分层')} value={current.customer.segment} />
              <Fact
                label={t('国家 / 地区')}
                value={current.customer.countryCode}
              />
              <Fact label={t('风险层级')} value={current.customer.riskTier} />
              <Fact
                label={t('案件负责人')}
                value={current.assignedAnalystId ? t('已分配') : t('等待领取')}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='flex items-center gap-2 text-sm'>
              <Banknote className='size-4 text-muted-foreground' />
              {t('关联账户')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className='grid grid-cols-2 gap-y-3 text-sm'>
              <Fact
                label={t('账户号码')}
                value={current.account.maskedNumber}
              />
              <Fact label={t('账户类型')} value={current.account.accountType} />
              <Fact label={t('币种')} value={current.account.currency} />
              <Fact label={t('状态')} value={current.account.status} />
              <Fact
                label={t('开户日期')}
                value={formatDate(current.account.openedOn, locale)}
              />
              <Fact
                label={t('已记录交易')}
                value={t('{count} 笔', {
                  count: current.transactions.length,
                })}
              />
            </div>
          </CardContent>
        </Card>
      </div>
      <Card className='overflow-hidden'>
        <CardHeader className='pb-3'>
          <div className='flex items-center justify-between'>
            <div>
              <CardTitle className='text-sm'>{t('关联交易记录')}</CardTitle>
              <p className='mt-1 text-xs text-muted-foreground'>
                {t('只读历史观察数据，不是账户余额或账本。')}
              </p>
            </div>
            <BadgeCheck className='size-4 text-muted-foreground' />
          </div>
        </CardHeader>
        {current.transactions.length === 0 ? (
          <CardContent className='text-sm text-muted-foreground'>
            {t('当前告警没有附带交易记录。')}
          </CardContent>
        ) : (
          <Table className='min-w-[42rem]' aria-label={t('关联交易记录')}>
            <TableHeader className='bg-muted/40'>
              <TableRow>
                <TableHead className='px-5 py-2.5 font-medium'>
                  {t('时间 / 引用')}
                </TableHead>
                <TableHead className='px-3 py-2.5 font-medium'>
                  {t('方向')}
                </TableHead>
                <TableHead className='px-3 py-2.5 font-medium'>
                  {t('金额')}
                </TableHead>
                <TableHead className='px-3 py-2.5 font-medium'>
                  {t('交易对手')}
                </TableHead>
                <TableHead className='px-5 py-2.5 font-medium'>
                  {t('账户 / 渠道')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {current.transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell className='px-5 py-3'>
                    <div className='font-medium text-foreground'>
                      {formatDate(transaction.occurredAt, locale)}
                    </div>
                    <div className='mt-1 font-mono text-[10px] text-muted-foreground'>
                      {transaction.externalReference}
                    </div>
                  </TableCell>
                  <TableCell className='px-3 py-3'>
                    {transaction.direction === 'incoming'
                      ? t('转入')
                      : t('转出')}
                  </TableCell>
                  <TableCell className='px-3 py-3 font-medium tabular-nums'>
                    {formatMoney(
                      transaction.amount,
                      transaction.currency,
                      locale
                    )}
                  </TableCell>
                  <TableCell className='px-3 py-3'>
                    <div>{transaction.counterpartyLabel}</div>
                    <div className='mt-1 text-[10px] text-muted-foreground'>
                      {transaction.counterpartyReference}
                    </div>
                  </TableCell>
                  <TableCell className='px-5 py-3'>
                    <div>{transaction.accountMaskedNumber}</div>
                    <div className='mt-1 text-muted-foreground'>
                      {transaction.channel}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </TabsContent>
  )
}

export function CaseSignals({ current }: { current: RiskCaseView }) {
  const { t } = useLocale()
  return (
    <TabsContent value='signals' className='space-y-3'>
      <div className='rounded-md border bg-muted/55 p-4 text-xs leading-5 text-muted-foreground'>
        {t(
          '来源系统提供这些可解释线索。分析员应核对涉及的交易与历史行为，并记录支持或反驳线索的证据。'
        )}
      </div>
      {current.signals.map((signal) => (
        <Card key={signal.code}>
          <CardContent className='flex gap-4 p-5'>
            <div className='mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground'>
              <ShieldAlert className='size-4' />
            </div>
            <div className='min-w-0 flex-1'>
              <div className='flex flex-wrap items-center gap-2'>
                <h3 className='text-sm font-semibold'>{signal.title}</h3>
                <SeverityBadge severity={signal.severity} />
              </div>
              <p className='mt-2 text-sm leading-6 text-muted-foreground'>
                {signal.explanation}
              </p>
              <div className='mt-3 flex flex-wrap items-center gap-1.5'>
                {signal.transactionReferences.map((reference) => (
                  <span
                    key={reference}
                    className='rounded bg-muted px-2 py-1 font-mono text-[10px] text-muted-foreground'
                  >
                    {reference}
                  </span>
                ))}
              </div>
              <div className='mt-3 font-mono text-[10px] tracking-wide text-muted-foreground'>
                {signal.code}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </TabsContent>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className='text-[11px] text-muted-foreground'>{label}</div>
      <div className='mt-1 text-xs font-medium break-words'>{value}</div>
    </div>
  )
}
