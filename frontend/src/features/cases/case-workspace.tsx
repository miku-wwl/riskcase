import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
  MarkerType,
} from '@xyflow/react'
import { toast } from 'sonner'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Banknote,
  BookOpenCheck,
  CircleHelp,
  Clock3,
  FileCheck2,
  Link2,
  LoaderCircle,
  LockKeyhole,
  MessageSquareText,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserRound,
  UserRoundCheck,
  Waypoints,
} from 'lucide-react'
import {
  AssessmentRequest,
  AssignRequest,
  CaseLinkKind,
  DecisionRequest,
  LinkRequest,
  NoteRequest,
  ResumeRequest,
  RiskAssessmentLevel,
  RiskCaseStatus,
  RiskDisposition,
  type GraphNodeView,
  type RiskCaseView,
  type SessionView,
} from '@/generated/riskcase-api'
import { ApiFailure } from './api-failure'
import { SeverityBadge, StatusBadge } from './case-labels'
import { categoryLabels, dispositionLabels } from './case-copy'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useDraft, draftKey } from '@/lib/drafts'
import {
  apiCall,
  clients,
  runIdempotentCaseMutation,
  pendingCaseMutation,
  recoverCaseMutation,
} from '@/lib/api'
import { caseKey, newestCase, confirmedCase } from '@/lib/case-state'
import { ApiError } from '@/lib/api-error'
import { formatDate, formatMoney } from './format'
import { useLocale } from '@/features/locale/locale-provider'
import { useTheme } from '@/context/theme-provider'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import '@xyflow/react/dist/style.css'

type MutationIntent = {
  operation: string
  expectedVersion: number
  payload: unknown
  perform: (key: string, ifMatch: string) => Promise<RiskCaseView>
  successMessage: string
  clearDraft?: () => void
}

export function CaseDetailPage() {
  const { caseId } = useParams({ from: '/_authenticated/cases/$caseId' })
  const queryClient = useQueryClient()
  const session = queryClient.getQueryData<SessionView>(['session'])
  if (!session || !caseId) return null
  return (
    <CaseWorkspace
      key={`${session.id}:${caseId}`}
      id={caseId}
      session={session}
    />
  )
}

function CaseWorkspace({ id, session }: { id: string; session: SessionView }) {
  const { t, locale } = useLocale()
  const queryClient = useQueryClient()
  const userId = session.id
  const queryKey = caseKey(userId, id)
  const [pending, setPending] = useState(() => pendingCaseMutation(userId, id))
  const caseQuery = useQuery({
    queryKey,
    structuralSharing: confirmedCase,
    queryFn: () => apiCall(() => clients.cases.getRiskCase(id)),
    enabled: Boolean(id),
    retry: false,
  })
  const isSupervisor = Boolean(session?.roles.includes('RiskSupervisor'))
  const investigator = Boolean(
    session?.roles.some((role) =>
      ['RiskAnalyst', 'SeniorAnalyst', 'RiskSupervisor'].includes(role)
    )
  )
  const analystsQuery = useQuery({
    queryKey: ['analysts', userId],
    queryFn: () => apiCall(() => clients.analysts.listAnalysts()),
    enabled: isSupervisor,
    staleTime: 60_000,
  })
  const current = caseQuery.data
  const noteDraft = useDraft(draftKey(id, userId, 'note'))
  const assessmentDraft = useDraft(draftKey(id, userId, 'assessment'))
  const decisionDraft = useDraft(draftKey(id, userId, 'decision'))
  const returnDraft = useDraft(draftKey(id, userId, 'return-reason'))
  const returnLength = Array.from(returnDraft.value.trim()).length
  const [returnOpen, setReturnOpen] = useState(false)
  const linkDraft = useDraft(draftKey(id, userId, 'link'))
  const [assessmentLevel, setAssessmentLevel] = useState<RiskAssessmentLevel>(
    RiskAssessmentLevel.Medium
  )
  const [disposition, setDisposition] = useState<RiskDisposition>(
    RiskDisposition.Monitor
  )
  const [assigneeId, setAssigneeId] = useState('')
  const [linkKind, setLinkKind] = useState<CaseLinkKind>(CaseLinkKind.Related)
  const [linkSource, setLinkSource] = useState('')
  const [linkTarget, setLinkTarget] = useState('')
  const [activeTab, setActiveTab] = useState('facts')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const action = useMutation<RiskCaseView, unknown, MutationIntent>({
    mutationFn: (intent) =>
      runIdempotentCaseMutation(
        userId,
        id,
        intent.operation,
        intent.expectedVersion,
        intent.payload,
        intent.perform
      ),
    onSuccess: (result, intent) => {
      if (queryClient.getQueryData<SessionView>(['session'])?.id !== userId)
        return
      queryClient.setQueryData(queryKey, (old: RiskCaseView | undefined) =>
        newestCase(old, result)
      )
      void queryClient.invalidateQueries({ queryKey })
      setPending(pendingCaseMutation(userId, id))
      void queryClient.invalidateQueries({ queryKey: ['cases'] })
      intent.clearDraft?.()
      toast.success(intent.successMessage)
    },
    onError: (error) => {
      setPending(pendingCaseMutation(userId, id))
      if (error instanceof ApiError && error.status === 412)
        void caseQuery.refetch()
    },
  })

  const runAction = (intent: Omit<MutationIntent, 'expectedVersion'>) => {
    if (!current) return
    action.mutate({ ...intent, expectedVersion: current.version })
  }

  if (caseQuery.isPending)
    return (
      <div className='grid min-h-96 place-items-center text-sm text-muted-foreground'>
        <span className='flex items-center gap-2'>
          <LoaderCircle className='size-4 animate-spin' />
          {t('正在读取调查资料…')}
        </span>
      </div>
    )
  if (caseQuery.isError || !current || !session) {
    return (
      <div className='space-y-4'>
        <Link
          className='inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground'
          to='/queue'
        >
          <ArrowLeft className='size-4' />
          {t('返回队列')}
        </Link>
        <ApiFailure
          error={caseQuery.error}
          onRetry={() => void caseQuery.refetch()}
        />
      </div>
    )
  }

  const assignedToMe = current.assignedAnalystId === session.id
  const isResolved = current.status === RiskCaseStatus.Resolved
  const canInvestigate = investigator && assignedToMe && !isResolved
  const canClaim =
    investigator &&
    !current.assignedAnalystId &&
    current.status === RiskCaseStatus.New
  const canReview =
    isSupervisor &&
    current.status === RiskCaseStatus.Reviewing &&
    !assignedToMe &&
    current.assessedById !== userId &&
    current.reviewSubmittedById !== userId &&
    !current.assessments.some((item) => item.assessorId === userId) &&
    !current.legacyAssessors.some(
      (item) => !item.assessorId || item.assessorId === userId
    ) &&
    Boolean(current.reviewedAssessmentId)
  const request = (
    operation: string,
    payload: unknown,
    perform: MutationIntent['perform'],
    successMessage: string,
    clearDraft?: () => void
  ) => runAction({ operation, payload, perform, successMessage, clearDraft })

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Link
          className='inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground'
          to='/queue'
        >
          <ArrowLeft className='size-4' />
          {t('返回风险队列')}
        </Link>
        <div className='flex items-center gap-2 text-xs text-muted-foreground'>
          <Clock3 className='size-3.5' />
          {t('最后更新')} {formatDate(current.lastModified, locale)}
          <span
            data-testid='case-version'
            className='rounded bg-muted px-2 py-1 font-mono'
          >
            v{current.version}
          </span>
          <Button
            size='sm'
            variant='ghost'
            onClick={() => void caseQuery.refetch()}
            aria-label={t('刷新案件')}
          >
            <RefreshCw className='size-3.5' />
          </Button>
        </div>
      </div>

      <Card className='gap-0'>
        <CardContent>
          <div className='flex flex-col justify-between gap-5 xl:flex-row xl:items-center'>
            <div className='min-w-0'>
              <div className='mb-3 flex flex-wrap items-center gap-2'>
                <StatusBadge status={current.status} />
                <SeverityBadge severity={current.alert.severity} />
                <span className='text-xs text-muted-foreground'>
                  {t(categoryLabels[current.alert.category])}
                </span>
              </div>
              <h1 className='text-2xl font-bold tracking-tight'>
                {current.customer.displayName}
                <span className='ml-2 text-base font-normal text-muted-foreground'>
                  · {current.alert.externalAlertId}
                </span>
              </h1>
              <p className='mt-2 text-sm text-muted-foreground'>
                {t('客户号')} {current.customer.customerNumber}
                {t('· 账户')} {current.account.maskedNumber}
                {t('· 来源')} {current.alert.sourceSystem}
                {t('· 检测于')} {formatDate(current.alert.detectedAt, locale)}
              </p>
            </div>
            <div className='grid grid-cols-2 gap-3 sm:min-w-72'>
              <div className='rounded-lg bg-muted/55 px-4 py-3'>
                <div className='text-[11px] text-muted-foreground'>
                  {t('上游风险分')}
                </div>
                <div className='mt-1 flex items-baseline gap-1'>
                  <span className='text-2xl font-semibold tabular-nums'>
                    {current.alert.riskScore ?? '—'}
                  </span>
                  <span className='text-xs text-muted-foreground'>/ 100</span>
                </div>
              </div>
              <div className='rounded-lg bg-muted/55 px-4 py-3'>
                <div className='text-[11px] text-muted-foreground'>
                  {t('可解释信号')}
                </div>
                <div className='mt-1 flex items-baseline gap-1'>
                  <span className='text-2xl font-semibold tabular-nums'>
                    {current.signals.length}
                  </span>
                  <span className='text-xs text-muted-foreground'>
                    {t('条')}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <Alert className='mt-4 text-xs'>
            <CircleHelp />
            <AlertDescription>
              {t(
                '告警评分和信号用于安排核查优先级。它们不能单独证明欺诈或洗钱，也不触发冻结资金或支付操作。'
              )}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {action.isError && (
        <ApiFailure
          error={action.error}
          onRetry={
            action.error instanceof ApiError && action.error.status === 412
              ? () => {
                  void caseQuery.refetch()
                  action.reset()
                }
              : action.variables
                ? () => action.mutate(action.variables!)
                : undefined
          }
        />
      )}
      {pending && (
        <div
          role='status'
          className='rounded-md border border-border bg-accent p-4 text-sm'
        >
          {t('上次写入结果尚未确认。请恢复原操作，服务端将核对原幂等键。')}
          <Button
            className='ml-3'
            variant='outline'
            disabled={action.isPending}
            onClick={async () => {
              try {
                const result = await recoverCaseMutation(pending)
                if (
                  queryClient.getQueryData<SessionView>(['session'])?.id !==
                  userId
                )
                  return
                queryClient.setQueryData(
                  queryKey,
                  (old: RiskCaseView | undefined) => newestCase(old, result)
                )
                await queryClient.invalidateQueries({ queryKey })
                void queryClient.invalidateQueries({ queryKey: ['cases'] })
                action.reset()
              } catch {
                toast.error(t('原操作尚未恢复，请检查连接和当前权限后重试。'))
              } finally {
                setPending(pendingCaseMutation(userId, id))
              }
            }}
          >
            {t('恢复上次操作')}
          </Button>
        </div>
      )}

      <div className='grid items-start gap-4 lg:grid-cols-12'>
        <section className='min-w-0 lg:col-span-8'>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className='mb-2 h-auto max-w-full flex-wrap justify-start'>
              <TabsTrigger value='facts'>{t('调查事实')}</TabsTrigger>
              <TabsTrigger value='signals'>
                {t('风险信号')}{' '}
                <span className='ml-1 text-[10px]'>
                  {current.signals.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value='graph'>{t('关系图谱')}</TabsTrigger>
              <TabsTrigger value='assessments'>{t('评估历史')}</TabsTrigger>
              <TabsTrigger value='audit'>{t('审计记录')}</TabsTrigger>
            </TabsList>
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
                      <Fact
                        label={t('客户分层')}
                        value={current.customer.segment}
                      />
                      <Fact
                        label={t('国家 / 地区')}
                        value={current.customer.countryCode}
                      />
                      <Fact
                        label={t('风险层级')}
                        value={current.customer.riskTier}
                      />
                      <Fact
                        label={t('案件负责人')}
                        value={
                          current.assignedAnalystId
                            ? t('已分配')
                            : t('等待领取')
                        }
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
                      <Fact
                        label={t('账户类型')}
                        value={current.account.accountType}
                      />
                      <Fact
                        label={t('币种')}
                        value={current.account.currency}
                      />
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
                      <CardTitle className='text-sm'>
                        {t('关联交易记录')}
                      </CardTitle>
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
                  <Table
                    className='min-w-[42rem]'
                    aria-label={t('关联交易记录')}
                  >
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
                        <h3 className='text-sm font-semibold'>
                          {signal.title}
                        </h3>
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

            <TabsContent value='graph' className='space-y-4'>
              <Card className='overflow-hidden'>
                <CardHeader className='pb-3'>
                  <div className='flex items-center justify-between'>
                    <div>
                      <CardTitle className='text-sm'>
                        {t('实体关系调查图')}
                      </CardTitle>
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {t(
                          '实线表示记录中的账户持有、交易活动和交易对手关系；紫色边表示人工调查关联。'
                        )}
                      </p>
                    </div>
                    <Waypoints className='size-4 text-muted-foreground' />
                  </div>
                </CardHeader>
                <CardContent className='p-0'>
                  <RiskGraph caseView={current} />
                </CardContent>
              </Card>
              {canInvestigate &&
                current.status === RiskCaseStatus.Investigating &&
                current.graphNodes.length > 1 && (
                  <Card>
                    <CardHeader className='pb-3'>
                      <CardTitle className='flex items-center gap-2 text-sm'>
                        <Link2 className='size-4' />
                        {t('记录调查关系')}
                      </CardTitle>
                      <p className='text-xs text-muted-foreground'>
                        {t(
                          '新关系会写入案件并出现在审计记录中。解释需说明它支持、反驳或关联哪项事实。'
                        )}
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className='grid gap-3 md:grid-cols-2'>
                        <div className='space-y-1.5'>
                          <Label htmlFor='link-source'>{t('起点实体')}</Label>
                          <select
                            id='link-source'
                            className='h-10 w-full rounded-md border bg-background px-3 text-sm'
                            value={linkSource || current.graphNodes[0]?.id}
                            onChange={(event) =>
                              setLinkSource(event.target.value)
                            }
                          >
                            {current.graphNodes.map((node) => (
                              <option key={node.id} value={node.id}>
                                {node.label} · {node.type}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className='space-y-1.5'>
                          <Label htmlFor='link-target'>{t('终点实体')}</Label>
                          <select
                            id='link-target'
                            className='h-10 w-full rounded-md border bg-background px-3 text-sm'
                            value={linkTarget || current.graphNodes[1]?.id}
                            onChange={(event) =>
                              setLinkTarget(event.target.value)
                            }
                          >
                            {current.graphNodes.map((node) => (
                              <option key={node.id} value={node.id}>
                                {node.label} · {node.type}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className='space-y-1.5 md:col-span-2'>
                          <Label htmlFor='link-kind'>{t('关系判断')}</Label>
                          <select
                            className='h-10 w-full rounded-md border bg-background px-3 text-sm'
                            value={linkKind}
                            onChange={(event) =>
                              setLinkKind(event.target.value as CaseLinkKind)
                            }
                            id='link-kind'
                          >
                            <option value={CaseLinkKind.Related}>
                              {t('相关线索')}
                            </option>
                            <option value={CaseLinkKind.Supports}>
                              {t('支持当前判断')}
                            </option>
                            <option value={CaseLinkKind.Contradicts}>
                              {t('反驳当前判断')}
                            </option>
                          </select>
                        </div>
                        <div className='space-y-1.5 md:col-span-2'>
                          <Label htmlFor='link-rationale'>
                            {t('事实说明')}
                          </Label>
                          <Textarea
                            id='link-rationale'
                            value={linkDraft.value}
                            onChange={(event) =>
                              linkDraft.setValue(event.target.value)
                            }
                            placeholder={t(
                              '描述这两个实体之间可观察到的关系，以及目前无法据此得出的结论。'
                            )}
                            maxLength={500}
                          />
                        </div>
                        <div className='flex items-center justify-between md:col-span-2'>
                          <span className='text-xs text-muted-foreground'>
                            {t('至少 20 个字符 · 草稿保存在当前浏览器')}
                          </span>
                          <Button
                            disabled={
                              action.isPending ||
                              linkDraft.value.trim().length < 20
                            }
                            onClick={() => {
                              const kind = linkKind
                              const source =
                                linkSource || current.graphNodes[0]?.id
                              const target =
                                linkTarget || current.graphNodes[1]?.id
                              const submitted = linkDraft.capture()
                              const rationale = submitted.value
                              request(
                                'relationship',
                                {
                                  sourceNodeId: source,
                                  targetNodeId: target,
                                  kind,
                                  rationale,
                                },
                                (key, tag) =>
                                  clients.cases.links(
                                    id,
                                    key,
                                    tag,
                                    new LinkRequest({
                                      sourceNodeId: source,
                                      targetNodeId: target,
                                      kind,
                                      rationale,
                                    })
                                  ),
                                t('关系线索已记录'),
                                () => linkDraft.clearIfUnchanged(submitted)
                              )
                            }}
                          >
                            <Plus className='size-4' />
                            {t('记录关系')}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
            </TabsContent>

            <TabsContent value='assessments' className='space-y-3'>
              {current.assessments.map((item) => (
                <Card key={item.id}>
                  <CardContent className='p-5'>
                    <div className='flex justify-between text-sm font-semibold'>
                      <span>
                        {t(assessmentLabel(item.level))} · v{item.caseVersion}
                      </span>
                      <span>
                        {current.reviewedAssessmentId === item.id
                          ? t('本次复核依据')
                          : t('历史评估')}
                      </span>
                    </div>
                    <p className='mt-3 text-sm leading-6'>{item.rationale}</p>
                    <p className='mt-2 text-xs text-muted-foreground'>
                      {t('评估人')}{' '}
                      {item.assessorId ?? t('未知（旧版保留快照）')} ·{' '}
                      {formatDate(item.assessedAt, locale)}
                      {t('· 调查基础 v')}
                      {item.basisVersion}
                    </p>
                    {item.isLegacy && (
                      <p className='mt-2 text-xs text-muted-foreground'>
                        {t('旧版仅保留最后一次依据，更早的评估内容不可重建。')}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
              {!current.assessments.length && (
                <p className='p-4 text-sm text-muted-foreground'>
                  {t('尚无风险评估记录。')}
                </p>
              )}
            </TabsContent>

            <TabsContent value='audit' className='space-y-3'>
              <Card>
                <CardHeader className='pb-3'>
                  <CardTitle className='text-sm'>
                    {t('案件审计时间线')}
                  </CardTitle>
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
          </Tabs>
        </section>

        <aside id='case-assignment' className='space-y-4 lg:col-span-4'>
          <Card>
            <CardHeader className='pb-3'>
              <CardTitle className='flex items-center gap-2 text-sm'>
                <UserRoundCheck className='size-4 text-muted-foreground' />
                {t('案件负责人')}
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-3'>
              <div className='rounded-md bg-muted/55 p-3'>
                <div className='text-xs text-muted-foreground'>
                  {t('当前分配')}
                </div>
                <div className='mt-1 truncate text-sm font-medium'>
                  {current.assignedAnalystId
                    ? assignedToMe
                      ? t('{email}（你）', { email: session.email })
                      : t('已分配给其他分析员')
                    : t('未分配')}
                </div>
              </div>
              {isSupervisor &&
                !isResolved &&
                current.status !== RiskCaseStatus.Reviewing && (
                  <div className='space-y-2'>
                    <Label htmlFor='assignee'>{t('分配 / 转交给分析员')}</Label>
                    <select
                      id='assignee'
                      className='h-10 w-full rounded-md border bg-background px-3 text-sm'
                      value={assigneeId}
                      onChange={(event) => setAssigneeId(event.target.value)}
                    >
                      <option value=''>{t('选择分析员')}</option>
                      {(analystsQuery.data ?? []).map((analyst) => (
                        <option key={analyst.id} value={analyst.id}>
                          {analyst.email}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant='outline'
                      className='w-full'
                      disabled={
                        !assigneeId ||
                        assigneeId === current.assignedAnalystId ||
                        action.isPending
                      }
                      onClick={() =>
                        request(
                          'assignment',
                          { analystId: assigneeId },
                          (key, tag) =>
                            clients.cases.assignment(
                              id,
                              key,
                              tag,
                              new AssignRequest({ analystId: assigneeId })
                            ),
                          t('案件负责人已更新')
                        )
                      }
                    >
                      <UserRoundCheck className='size-4' />
                      {t('更新负责人')}
                    </Button>
                  </div>
                )}
              {canClaim && (
                <Button
                  className='w-full'
                  disabled={action.isPending}
                  onClick={() =>
                    request(
                      'assignment',
                      { analystId: session.id },
                      (key, tag) =>
                        clients.cases.assignment(
                          id,
                          key,
                          tag,
                          new AssignRequest({ analystId: session.id })
                        ),
                      t('案件已分配给你')
                    )
                  }
                >
                  <UserRoundCheck className='size-4' />
                  {t('领取案件')}
                </Button>
              )}
              {canInvestigate && current.status === RiskCaseStatus.New && (
                <Button
                  className='w-full'
                  disabled={action.isPending}
                  onClick={() =>
                    request(
                      'start',
                      null,
                      (key, tag) => clients.cases.start(id, key, tag),
                      t('调查已开始')
                    )
                  }
                >
                  <Activity className='size-4' />
                  {t('开始调查')}
                </Button>
              )}
              {!isResolved &&
                current.assignedAnalystId &&
                !assignedToMe &&
                !isSupervisor && (
                  <p className='text-xs leading-5 text-muted-foreground'>
                    {t(
                      '此案件由其他分析员负责。你可以查看调查事实与审计历史。'
                    )}
                  </p>
                )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='pb-3'>
              <CardTitle className='flex items-center gap-2 text-sm'>
                <BookOpenCheck className='size-4 text-muted-foreground' />
                {t('调查记录')}
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              {current.assessmentLevel && (
                <div className='rounded-md border bg-muted/55 p-3'>
                  <div className='flex items-center justify-between text-xs'>
                    <span className='text-muted-foreground'>
                      {t('当前风险评估')}
                    </span>
                    <span className='font-semibold text-foreground'>
                      {t(assessmentLabel(current.assessmentLevel))}
                    </span>
                  </div>
                  <p className='mt-2 text-xs leading-5 text-muted-foreground'>
                    {current.assessmentRationale}
                  </p>
                  <p className='mt-2 text-[10px] text-muted-foreground'>
                    {t('保存时间')} {formatDate(current.assessedAt, locale)}
                  </p>
                </div>
              )}
              {canInvestigate &&
                current.status === RiskCaseStatus.Investigating && (
                  <div className='space-y-3'>
                    <div className='space-y-1.5'>
                      <Label htmlFor='note'>{t('调查笔记')}</Label>
                      <Textarea
                        id='note'
                        value={noteDraft.value}
                        onChange={(event) =>
                          noteDraft.setValue(event.target.value)
                        }
                        placeholder={t(
                          '写下已核对的事实、未解决的问题或下一步调查计划。'
                        )}
                        maxLength={2000}
                      />
                    </div>
                    <div className='flex items-center justify-between'>
                      <span className='text-[11px] text-muted-foreground'>
                        {noteDraft.value.length}
                        {t('/2000 · 自动保存在浏览器')}
                      </span>
                      <Button
                        size='sm'
                        variant='outline'
                        disabled={action.isPending || !noteDraft.value.trim()}
                        onClick={() => {
                          const submitted = noteDraft.capture()
                          const text = submitted.value
                          request(
                            'note',
                            { text },
                            (key, tag) =>
                              clients.cases.notes(
                                id,
                                key,
                                tag,
                                new NoteRequest({ text })
                              ),
                            t('调查笔记已保存'),
                            () => noteDraft.clearIfUnchanged(submitted)
                          )
                        }}
                      >
                        <MessageSquareText className='size-3.5' />
                        {t('保存笔记')}
                      </Button>
                    </div>
                    <div className='border-t pt-3' />
                    <div className='space-y-1.5'>
                      <Label htmlFor='assessment-level'>
                        {t('评估风险等级')}
                      </Label>
                      <select
                        id='assessment-level'
                        value={assessmentLevel}
                        onChange={(event) =>
                          setAssessmentLevel(
                            event.target.value as RiskAssessmentLevel
                          )
                        }
                        className='h-10 w-full rounded-md border bg-background px-3 text-sm'
                      >
                        <option value={RiskAssessmentLevel.Low}>
                          {t('低')}
                        </option>
                        <option value={RiskAssessmentLevel.Medium}>
                          {t('中')}
                        </option>
                        <option value={RiskAssessmentLevel.High}>
                          {t('高')}
                        </option>
                        <option value={RiskAssessmentLevel.Critical}>
                          {t('紧急')}
                        </option>
                      </select>
                    </div>
                    <div className='space-y-1.5'>
                      <Label htmlFor='assessment-rationale'>
                        {t('评估依据')}
                      </Label>
                      <Textarea
                        id='assessment-rationale'
                        value={assessmentDraft.value}
                        onChange={(event) =>
                          assessmentDraft.setValue(event.target.value)
                        }
                        placeholder={t(
                          '结合信号和已核实事实解释等级；说明还存在哪些不确定性。'
                        )}
                        maxLength={1500}
                      />
                    </div>
                    <Button
                      className='w-full'
                      disabled={
                        action.isPending ||
                        assessmentDraft.value.trim().length < 20
                      }
                      onClick={() => {
                        const submitted = assessmentDraft.capture()
                        const rationale = submitted.value
                        request(
                          'assessment',
                          { level: assessmentLevel, rationale },
                          (key, tag) =>
                            clients.cases.assessment(
                              id,
                              key,
                              tag,
                              new AssessmentRequest({
                                level: assessmentLevel,
                                rationale,
                              })
                            ),
                          t('风险评估已保存'),
                          () => assessmentDraft.clearIfUnchanged(submitted)
                        )
                      }}
                    >
                      <FileCheck2 className='size-4' />
                      {t('保存风险评估')}
                    </Button>
                    <p className='text-[11px] leading-4 text-muted-foreground'>
                      {t('评估依据至少 20 个字符。提交复核前必须保存评估。')}
                    </p>
                    {current.assessmentLevel && (
                      <Button
                        variant='outline'
                        className='w-full'
                        disabled={action.isPending}
                        onClick={() =>
                          request(
                            'review',
                            null,
                            (key, tag) => clients.cases.review(id, key, tag),
                            t('案件已提交独立复核')
                          )
                        }
                      >
                        <ArrowRight className='size-4' />
                        {t('提交独立复核')}
                      </Button>
                    )}
                  </div>
                )}
              {(canInvestigate || isSupervisor) &&
                current.status === RiskCaseStatus.Reviewing && (
                  <div className='space-y-3'>
                    <div className='rounded-md border border-border bg-accent p-3 text-xs leading-5 text-accent-foreground'>
                      {t(
                        '案件已提交复核，调查事实、评估和分配均已冻结。退回后须重新评估并提交。'
                      )}
                    </div>
                    <Button
                      variant='outline'
                      className='w-full'
                      disabled={action.isPending}
                      onClick={() => setReturnOpen(true)}
                    >
                      <RefreshCw className='size-4' />
                      {t('退回调查')}
                    </Button>
                  </div>
                )}
              {canReview && (
                <div className='space-y-3'>
                  <div className='rounded-md border border-border bg-accent p-3 text-xs leading-5 text-accent-foreground'>
                    {t(
                      '本次复核对应下方已冻结的评估记录；评估作者与复核人员独立。'
                    )}
                  </div>
                  <div className='space-y-1.5'>
                    <Label htmlFor='disposition'>{t('处置建议')}</Label>
                    <select
                      id='disposition'
                      value={disposition}
                      onChange={(event) =>
                        setDisposition(event.target.value as RiskDisposition)
                      }
                      className='h-10 w-full rounded-md border bg-background px-3 text-sm'
                    >
                      <option value={RiskDisposition.Escalate}>
                        {t('升级调查')}
                      </option>
                      <option value={RiskDisposition.Monitor}>
                        {t('继续监测')}
                      </option>
                      <option value={RiskDisposition.CloseFalsePositive}>
                        {t('误报结案')}
                      </option>
                      <option value={RiskDisposition.ReferForAmlReview}>
                        {t('转交 AML 复核')}
                      </option>
                    </select>
                  </div>
                  <div className='space-y-1.5'>
                    <Label htmlFor='decision-rationale'>{t('处置依据')}</Label>
                    <Textarea
                      id='decision-rationale'
                      value={decisionDraft.value}
                      onChange={(event) =>
                        decisionDraft.setValue(event.target.value)
                      }
                      placeholder={t(
                        '引用调查结论、支持与反驳的事实，以及后续处理理由。'
                      )}
                      maxLength={2000}
                    />
                  </div>
                  <Button
                    className='w-full'
                    disabled={
                      action.isPending || decisionDraft.value.trim().length < 20
                    }
                    onClick={() => setConfirmOpen(true)}
                  >
                    <BadgeCheck className='size-4' />
                    {t('提交处置决定')}
                  </Button>
                  <p className='text-[11px] leading-4 text-muted-foreground'>
                    {t(
                      '本系统完成处置记录即结案；监测、升级或 AML 转交由下游团队另行执行。'
                    )}
                  </p>
                </div>
              )}
              {current.status === RiskCaseStatus.Resolved && (
                <div className='rounded-md border border-border bg-muted p-3 text-xs leading-5 text-foreground'>
                  <LockKeyhole className='mr-1 inline size-3.5' />
                  {t('案件已结案并锁定。调查与复核历史只读保存。')}
                </div>
              )}
              {!canInvestigate && !canReview && !canClaim && !isResolved && (
                <p className='text-xs leading-5 text-muted-foreground'>
                  {t(
                    '当前角色或案件分配状态不允许写入。可查看资料与事件历史。'
                  )}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='pb-3'>
              <CardTitle className='text-sm'>{t('近期笔记')}</CardTitle>
            </CardHeader>
            <CardContent>
              {current.notes.length === 0 ? (
                <p className='text-xs text-muted-foreground'>
                  {t('尚无调查笔记。')}
                </p>
              ) : (
                <div className='space-y-3'>
                  {[...current.notes]
                    .reverse()
                    .slice(0, 3)
                    .map((note) => (
                      <div
                        key={note.id}
                        className='border-l-2 border-primary/30 pl-3'
                      >
                        <p className='text-xs leading-5 text-foreground'>
                          {note.text}
                        </p>
                        <p className='mt-1 text-[10px] text-muted-foreground'>
                          {formatDate(note.occurredAt, locale)} · v
                          {note.caseVersion}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      <Dialog
        open={returnOpen}
        onOpenChange={(open) => {
          if (!action.isPending) setReturnOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('退回调查并记录原因')}</DialogTitle>
            <DialogDescription>
              {t(
                '案件将恢复调查，当前评估失效。请说明需要补充或纠正的具体事实，经办人须重新评估后提交复核。'
              )}
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-2'>
            <Label htmlFor='return-reason'>{t('退回原因')}</Label>
            <Textarea
              id='return-reason'
              rows={6}
              value={returnDraft.value}
              onChange={(event) => returnDraft.setValue(event.target.value)}
              aria-describedby='return-validation'
              aria-invalid={returnLength < 20 || returnLength > 1500}
              placeholder={t(
                '说明评估缺少哪些依据，以及需要进一步核实的事项。'
              )}
            />
            <p id='return-validation' className='text-xs text-muted-foreground'>
              {t('请输入 20 至 1500 个字符的具体原因，当前 {count} 个字符。', {
                count: returnLength,
              })}
            </p>
          </div>
          {action.isError && <ApiFailure error={action.error} />}
          <DialogFooter>
            <Button
              variant='outline'
              disabled={action.isPending}
              onClick={() => setReturnOpen(false)}
            >
              {t('取消')}
            </Button>
            <Button
              disabled={
                action.isPending ||
                Boolean(pending) ||
                current.status !== RiskCaseStatus.Reviewing ||
                returnLength < 20 ||
                returnLength > 1500
              }
              onClick={() => {
                const submitted = returnDraft.capture()
                const reason = submitted.value.trim()
                request(
                  'resume',
                  { reason },
                  (key, tag) =>
                    clients.cases.resume(
                      id,
                      key,
                      tag,
                      new ResumeRequest({ reason })
                    ),
                  t('案件已退回调查，原因已记录'),
                  () => {
                    const unchanged =
                      returnDraft.capture().revision === submitted.revision
                    returnDraft.clearIfUnchanged(submitted)
                    if (unchanged) setReturnOpen(false)
                  }
                )
              }}
            >
              {action.isPending ? t('正在记录…') : t('确认退回并记录')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('确认提交独立处置')}</DialogTitle>
            <DialogDescription>
              {t(
                '此操作会关闭案件并写入不可静默修改的审计事件。请检查处置内容。'
              )}
            </DialogDescription>
          </DialogHeader>
          <div className='rounded-md border bg-muted/55 p-4'>
            <div className='text-sm font-semibold'>
              {t(dispositionLabels[disposition] ?? disposition)}
            </div>
            <p className='mt-2 text-sm leading-6 text-muted-foreground'>
              {decisionDraft.value}
            </p>
          </div>
          <DialogFooter>
            <Button variant='outline' onClick={() => setConfirmOpen(false)}>
              {t('返回检查')}
            </Button>
            <Button
              disabled={action.isPending}
              onClick={() => {
                const submitted = decisionDraft.capture()
                const rationale = submitted.value
                request(
                  'decision',
                  { disposition, rationale },
                  (key, tag) =>
                    clients.cases.decision(
                      id,
                      key,
                      tag,
                      new DecisionRequest({ disposition, rationale })
                    ),
                  t('处置决定已记录'),
                  () => decisionDraft.clearIfUnchanged(submitted)
                )
                setConfirmOpen(false)
              }}
            >
              {t('确认并记录处置')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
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

function RiskGraph({ caseView }: { caseView: RiskCaseView }) {
  const { t } = useLocale()
  const { resolvedTheme } = useTheme()
  const [selected, setSelected] = useState<GraphNodeView | null>(null)
  const nodes = useMemo<Node<GraphNodeView, 'riskNode'>[]>(() => {
    const col: Record<string, number> = {
      customer: 0,
      account: 1,
      transaction: 2,
      counterparty: 3,
    }
    const rowCount: Record<string, number> = {}
    return caseView.graphNodes.map((item) => {
      const row = rowCount[item.type] ?? 0
      rowCount[item.type] = row + 1
      return {
        id: item.id,
        type: 'riskNode',
        position: { x: (col[item.type] ?? 1) * 260 + 20, y: row * 125 + 24 },
        data: item,
        draggable: false,
      }
    })
  }, [caseView.graphNodes])
  const edges = useMemo<Edge[]>(
    () =>
      caseView.graphEdges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        type: 'smoothstep',
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: edge.rationale ? 'var(--chart-3)' : 'var(--muted-foreground)',
        },
        style: {
          stroke: edge.rationale ? 'var(--chart-3)' : 'var(--muted-foreground)',
          strokeWidth: edge.rationale ? 2 : 1.5,
        },
        labelStyle: { fill: 'var(--foreground)', fontSize: 10 },
        labelBgStyle: { fill: 'var(--card)', fillOpacity: 0.88 },
        title: edge.rationale ?? undefined,
      })),
    [caseView.graphEdges]
  )
  const nodeTypes = useMemo<NodeTypes>(() => ({ riskNode: RiskGraphNode }), [])
  const maxRows = Math.max(
    1,
    ...Object.values(
      nodes.reduce<Record<string, number>>((counts, node) => {
        const kind = node.data.type
        counts[kind] = (counts[kind] ?? 0) + 1
        return counts
      }, {})
    )
  )
  return (
    <>
      <div className='h-[29rem] w-full border-y bg-muted/30'>
        {nodes.length === 0 ? (
          <div className='grid h-full place-items-center text-sm text-muted-foreground'>
            {t('当前告警没有可展示的关系数据。')}
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            colorMode={resolvedTheme}
            onNodeClick={(_, node) => setSelected(node.data as GraphNodeView)}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
            fitView
            fitViewOptions={{ padding: 0.18, maxZoom: 1.2 }}
            minZoom={0.3}
            maxZoom={1.5}
            proOptions={{ hideAttribution: true }}
          >
            <Background color='var(--border)' gap={18} size={1} />
            <Controls position='bottom-left' showInteractive={false} />
          </ReactFlow>
        )}
        <div className='pointer-events-none sr-only'>
          {t(
            '图谱共 {nodes} 个实体节点和 {edges} 条关系，最多 {rows} 个同类实体。',
            { nodes: nodes.length, edges: edges.length, rows: maxRows }
          )}
        </div>
      </div>
      {selected && (
        <div className='space-y-1 px-6 py-3' aria-live='polite'>
          <p className='text-sm font-semibold'>{selected.label}</p>
          <p className='text-xs break-words text-muted-foreground'>
            {selected.detail}
          </p>
        </div>
      )}
    </>
  )
}

type RiskGraphNode = Node<GraphNodeView, 'riskNode'>
function RiskGraphNode({ data }: NodeProps<RiskGraphNode>) {
  const { t } = useLocale()
  const typeName =
    (
      {
        customer: t('客户'),
        account: t('账户'),
        transaction: t('交易'),
        counterparty: t('交易对手'),
      } as Record<string, string>
    )[data.type] ?? data.type
  return (
    <div
      className={`w-[188px] rounded-lg border bg-card p-3 shadow-md ${data.isAlertSubject ? 'border-ring ring-2 ring-ring/40' : 'border-border'}`}
    >
      <Handle
        type='target'
        position={Position.Left}
        className='!size-2 !border-background !bg-muted-foreground'
      />
      <div className='mb-1 flex items-center justify-between'>
        <span className='text-[9px] font-semibold tracking-[0.12em] text-primary uppercase'>
          {typeName}
        </span>
        {data.isAlertSubject && (
          <span className='rounded-full bg-muted px-1.5 py-0.5 text-[8px] font-semibold text-primary'>
            {t('告警主体')}
          </span>
        )}
      </div>
      <div
        className='truncate text-xs font-semibold text-foreground'
        title={data.label}
      >
        {data.label}
      </div>
      <div
        className='mt-1 line-clamp-2 text-[9px] leading-4 text-muted-foreground'
        title={data.detail}
      >
        {data.detail}
      </div>
      <Handle
        type='source'
        position={Position.Right}
        className='!size-2 !border-background !bg-muted-foreground'
      />
    </div>
  )
}

function assessmentLabel(level: string) {
  return (
    (
      { low: '低', medium: '中', high: '高', critical: '紧急' } as Record<
        string,
        string
      >
    )[level] ?? level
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
