import { useQuery, useQueries, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  BriefcaseBusiness,
  ClipboardCheck,
  SearchCheck,
  UserCheck,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiFailure } from '@/features/cases/api-failure'
import { SeverityBadge, StatusBadge } from '@/features/cases/case-labels'
import { categoryLabels, severityLabels } from '@/features/cases/case-copy'
import { formatDate } from '@/features/cases/format'
import { useLocale } from '@/features/locale/locale-provider'
import {
  RiskAlertCategory,
  RiskCaseStatus,
  RiskSeverity,
  type SessionView,
} from '@/generated/riskcase-api'
import { apiCall, clients } from '@/lib/api'

const severities = Object.values(RiskSeverity)
const categories = Object.values(RiskAlertCategory)

export function Dashboard() {
  const { t, locale } = useLocale()
  const userId = useQueryClient().getQueryData<SessionView>(['session'])?.id
  const filters = [
    { id: 'all' },
    { id: 'assigned', mine: true },
    { id: 'new', status: RiskCaseStatus.New },
    { id: 'investigating', status: RiskCaseStatus.Investigating },
    { id: 'reviewing', status: RiskCaseStatus.Reviewing },
    { id: 'resolved', status: RiskCaseStatus.Resolved },
    ...severities.map((severity) => ({ id: severity, severity })),
    ...categories.map((category) => ({ id: category, category })),
  ] as const
  const counts = useQueries({
    queries: filters.map((filter) => ({
      queryKey: ['cases', userId, 'count', filter.id],
      queryFn: async () =>
        (
          await apiCall(() =>
            clients.cases.listRiskCases(
              'status' in filter ? filter.status : undefined,
              'category' in filter ? filter.category : undefined,
              'severity' in filter ? filter.severity : undefined,
              undefined,
              'mine' in filter,
              1,
              1
            )
          )
        ).totalItems,
      enabled: Boolean(userId),
    })),
  })
  const totals = new Map(
    filters.map((filter, index) => [filter.id, counts[index].data])
  )
  const queue = useQuery({
    queryKey: ['cases', userId, 'dashboard-preview'],
    queryFn: () =>
      apiCall(() =>
        clients.cases.listRiskCases(
          undefined,
          undefined,
          undefined,
          undefined,
          false,
          1,
          10
        )
      ),
    enabled: Boolean(userId),
  })
  const fullTotal = totals.get('all')
  const resolved = totals.get('resolved')
  const open =
    fullTotal !== undefined && resolved !== undefined
      ? fullTotal - resolved
      : undefined
  const metrics = [
    {
      label: '未结案件',
      value: open,
      icon: BriefcaseBusiness,
      description: '包含新告警、调查中及待复核案件',
    },
    {
      label: '分配给我',
      value: totals.get('assigned'),
      icon: UserCheck,
      description: '所有分配给当前分析员的案件',
    },
    {
      label: '等待复核',
      value: totals.get('reviewing'),
      icon: SearchCheck,
      description: '等待独立复核',
    },
    {
      label: '已结案记录',
      value: resolved,
      icon: ClipboardCheck,
      description: '已记录最终处置',
    },
  ]
  const activity = [...(queue.data?.items ?? [])]
    .sort((a, b) => b.lastModified.getTime() - a.lastModified.getTime())
    .slice(0, 5)
  const nameCounts = new Map<string, number>()
  for (const item of activity) {
    nameCounts.set(
      item.customerName,
      (nameCounts.get(item.customerName) ?? 0) + 1
    )
  }
  const failed = counts.some((query) => query.isError)
  const display = (value: number | undefined) =>
    value?.toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-NZ') ?? '—'

  return (
    <section className='space-y-5'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            {t('风险调查总览')}
          </h1>
          <p className='text-muted-foreground'>
            {t('RiskCase 使用合成演示数据 · 不连接真实银行系统')}
          </p>
        </div>
        <Link to='/queue' className={buttonVariants()}>
          {t('风险告警队列')}
        </Link>
      </div>
      {failed && (
        <ApiFailure
          error={counts.find((query) => query.isError)?.error}
          onRetry={() => {
            for (const query of counts) if (query.isError) void query.refetch()
          }}
        />
      )}
      <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
        {metrics.map((metric) => (
          <Card key={metric.label} className='gap-2'>
            <CardHeader className='flex flex-row items-center justify-between space-y-0'>
              <CardTitle className='text-sm font-medium'>
                {t(metric.label)}
              </CardTitle>
              <metric.icon className='size-4 text-muted-foreground' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold tabular-nums'>
                {display(metric.value)}
              </div>
              <p className='text-xs text-muted-foreground'>
                {t(metric.description)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className='grid min-w-0 gap-4 xl:grid-cols-7'>
        <Card className='gap-4 xl:col-span-4'>
          <CardHeader>
            <CardTitle>{t('告警队列概况')}</CardTitle>
            <CardDescription>
              {t('范围为你有权查看的全部案件。')}
            </CardDescription>
          </CardHeader>
          <CardContent className='grid gap-5 sm:grid-cols-2'>
            <Distribution
              title={t('严重程度')}
              values={severities.map((value) => [
                t(severityLabels[value]),
                totals.get(value),
              ])}
              total={fullTotal}
            />
            <div className='space-y-4'>
              <Distribution
                title={t('告警类别')}
                values={categories.map((value) => [
                  t(categoryLabels[value]),
                  totals.get(value),
                ])}
                total={fullTotal}
              />
              <div className='border-t pt-3 text-sm text-muted-foreground'>
                {t('新告警')}{' '}
                <strong className='text-foreground'>
                  {display(totals.get('new'))}
                </strong>
                <span className='mx-2'>·</span>
                {t('调查中')}{' '}
                <strong className='text-foreground'>
                  {display(totals.get('investigating'))}
                </strong>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className='min-w-0 gap-4 xl:col-span-3'>
          <CardHeader>
            <CardTitle>{t('最近更新')}</CardTitle>
            <CardDescription>
              {t('按当前队列前十条案件的更新时间排列。')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {queue.isPending ? (
              <Skeleton className='h-32' />
            ) : queue.isError ? (
              <ApiFailure
                error={queue.error}
                onRetry={() => void queue.refetch()}
              />
            ) : activity.length === 0 ? (
              <p className='text-sm text-muted-foreground'>
                {t('没有符合条件的案件。')}
              </p>
            ) : (
              <Table aria-label={t('最近更新')}>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('客户')}</TableHead>
                    <TableHead>{t('状态')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activity.map((item) => {
                    const reference =
                      (nameCounts.get(item.customerName) ?? 0) > 1
                        ? `${item.alert.sourceSystem} · ${item.alert.externalAlertId}`
                        : undefined
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Link
                            to='/cases/$caseId'
                            params={{ caseId: item.id }}
                            className='font-medium hover:underline'
                            aria-label={
                              reference
                                ? `${item.customerName} · ${reference}`
                                : undefined
                            }
                          >
                            {item.customerName}
                            {reference && (
                              <span className='block text-xs break-all text-muted-foreground'>
                                {reference}
                              </span>
                            )}
                          </Link>
                          <p className='text-xs text-muted-foreground'>
                            {formatDate(item.lastModified, locale)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <div className='flex flex-wrap gap-1'>
                            <SeverityBadge severity={item.alert.severity} />
                            <StatusBadge status={item.status} />
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

function Distribution({
  title,
  values,
  total,
}: {
  title: string
  values: [string, number | undefined][]
  total?: number
}) {
  return (
    <div className='space-y-3'>
      <h3 className='text-sm font-medium'>{title}</h3>
      {values.map(([label, value]) => (
        <div className='space-y-1' key={label}>
          <div className='flex items-center justify-between gap-2 text-xs'>
            <span>{label}</span>
            <span className='text-muted-foreground tabular-nums'>
              {value ?? '—'}
            </span>
          </div>
          <div
            className='h-1.5 overflow-hidden rounded-full bg-muted'
            aria-hidden='true'
          >
            <div
              className='h-full rounded-full bg-primary'
              style={{
                width: total && value ? (value / total) * 100 + '%' : '0%',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
