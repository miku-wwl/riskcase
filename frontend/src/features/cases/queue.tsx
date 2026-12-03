import { useDeferredValue, useMemo, useState } from 'react'
import {
  useQuery,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import {
  functionalUpdate,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
} from '@tanstack/react-table'
import { Ellipsis } from 'lucide-react'
import {
  DataTableColumnHeader,
  DataTablePagination,
  DataTableToolbar,
} from '@/components/data-table'
import { DataTableRows } from '@/components/data-table/rows'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  RiskCaseStatus,
  type RiskCaseQueueItem,
  type SessionView,
} from '@/generated/riskcase-api'
import { apiCall, clients } from '@/lib/api'
import { useLocale } from '@/features/locale/locale-provider'
import { ApiFailure } from './api-failure'
import { SeverityBadge, StatusBadge } from './case-labels'
import { categoryLabels, severityLabels, statusLabels } from './case-copy'
import { formatDate } from './format'
import { queueSearch, type QueueSearch } from './queue-search'

const copy = {
  '/queue': {
    title: '风险告警队列',
    description: '筛选告警并打开案件，核查风险信号与调查记录。',
  },
  '/assigned': { title: '分配给我', description: '查看由你负责的案件。' },
  '/review': { title: '等待复核', description: '查阅待独立复核的案件。' },
  '/resolved': {
    title: '已结案记录',
    description: '查阅已完成的处置和审计记录。',
  },
} as const

type QueuePath = keyof typeof copy
const emptyRows: RiskCaseQueueItem[] = []
const filterKeys = ['status', 'category', 'severity'] as const

export function Queue({ path }: { path: QueuePath }) {
  const { t, locale } = useLocale()
  const session = useQueryClient().getQueryData<SessionView>(['session'])
  const rawSearch = useSearch({ strict: false })
  const search = queueSearch.parse(rawSearch)
  const navigate = useNavigate()
  const [sorting, setSorting] = useState<SortingState>([])
  const deferredText = useDeferredValue(search.q?.trim())
  const fixedStatus =
    path === '/review'
      ? RiskCaseStatus.Reviewing
      : path === '/resolved'
        ? RiskCaseStatus.Resolved
        : undefined
  const pagination = {
    pageIndex: (search.page ?? 1) - 1,
    pageSize: search.size ?? 10,
  }
  const status = fixedStatus ?? search.status
  const queue = useQuery({
    queryKey: [
      'cases',
      session?.id,
      path,
      status,
      search.category,
      search.severity,
      deferredText,
      pagination.pageIndex,
      pagination.pageSize,
    ],
    queryFn: () =>
      apiCall(() =>
        clients.cases.listRiskCases(
          status,
          search.category,
          search.severity,
          deferredText || undefined,
          path === '/assigned',
          pagination.pageIndex + 1,
          pagination.pageSize
        )
      ),
    enabled: Boolean(session),
    placeholderData: keepPreviousData,
  })

  function update(next: QueueSearch) {
    void navigate({
      to: path,
      search: { ...search, ...next },
      replace: true,
      resetScroll: false,
    })
  }

  const filters: ColumnFiltersState = filterKeys.flatMap((id) =>
    search[id] && !(id === 'status' && fixedStatus)
      ? [{ id, value: [search[id]] }]
      : []
  )
  const columns = useMemo<ColumnDef<RiskCaseQueueItem>[]>(
    () => [
      {
        id: 'case',
        accessorKey: 'customerName',
        enableHiding: false,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('客户')} />
        ),
        cell: ({ row: { original: item } }) => (
          <Link
            to='/cases/$caseId'
            params={{ caseId: item.id }}
            className='block min-w-38 font-medium hover:underline'
          >
            <span>{item.customerName}</span>
            <span className='block text-xs font-normal text-muted-foreground'>
              {item.alert.externalAlertId} · {item.accountMaskedNumber}
            </span>
          </Link>
        ),
      },
      {
        id: 'status',
        accessorKey: 'status',
        enableSorting: false,
        header: t('状态'),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'category',
        accessorFn: (row) => row.alert.category,
        enableSorting: false,
        header: t('告警类别'),
        cell: ({ row }) => t(categoryLabels[row.original.alert.category]),
      },
      {
        id: 'severity',
        accessorFn: (row) => row.alert.severity,
        enableSorting: false,
        header: t('严重程度'),
        cell: ({ row }) => (
          <SeverityBadge severity={row.original.alert.severity} />
        ),
      },
      {
        id: 'assignee',
        accessorKey: 'assignedAnalystId',
        enableSorting: false,
        header: t('案件负责人'),
        cell: ({ row }) => {
          const assignee = row.original.assignedAnalystId
          return session && assignee === session.id ? (
            session.email
          ) : assignee ? (
            <span className='font-mono text-xs' title={assignee}>
              {assignee.slice(0, 8)}
            </span>
          ) : (
            t('未分配')
          )
        },
      },
      {
        id: 'updated',
        accessorFn: (row) => row.lastModified?.getTime() ?? 0,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('最后更新')} />
        ),
        cell: ({ row }) => formatDate(row.original.lastModified, locale),
      },
      {
        id: 'actions',
        enableHiding: false,
        enableSorting: false,
        header: () => <span className='sr-only'>{t('操作')}</span>,
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='ghost' size='icon' aria-label={t('操作')}>
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end'>
              <DropdownMenuItem asChild>
                <Link to='/cases/$caseId' params={{ caseId: row.original.id }}>
                  {t('打开案件')}
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, locale, session]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: queue.data?.items ?? emptyRows,
    columns,
    state: {
      sorting,
      pagination,
      globalFilter: search.q ?? '',
      columnFilters: filters,
    },
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualFiltering: true,
    manualPagination: true,
    pageCount: Math.max(1, queue.data?.totalPages ?? 1),
    onGlobalFilterChange: (value: string) =>
      update({ q: value || undefined, page: undefined }),
    onColumnFiltersChange: (value) => {
      const next = functionalUpdate(value, filters)
      update(
        queueSearch.parse({
          status: (
            next.find((item) => item.id === 'status')?.value as
              | string[]
              | undefined
          )?.[0],
          category: (
            next.find((item) => item.id === 'category')?.value as
              | string[]
              | undefined
          )?.[0],
          severity: (
            next.find((item) => item.id === 'severity')?.value as
              | string[]
              | undefined
          )?.[0],
          page: undefined,
        })
      )
    },
    onPaginationChange: (value) => {
      const next = functionalUpdate(value, pagination)
      update({
        page:
          next.pageSize === pagination.pageSize
            ? next.pageIndex + 1
            : undefined,
        size: next.pageSize,
      })
    },
    onSortingChange: setSorting,
  })

  const filterOptions = (values: Record<string, string>) =>
    Object.entries(values).map(([value, label]) => ({ value, label: t(label) }))
  return (
    <section className='flex min-w-0 flex-col gap-4'>
      <div>
        <h1 className='text-2xl font-bold tracking-tight'>
          {t(copy[path].title)}
        </h1>
        <p className='text-muted-foreground'>{t(copy[path].description)}</p>
      </div>
      <DataTableToolbar
        table={table}
        searchPlaceholder={t('搜索客户、账户、告警或信号')}
        searchLabel={t('搜索案件')}
        resetLabel={t('重置')}
        filters={[
          ...(fixedStatus
            ? []
            : [
                {
                  columnId: 'status',
                  title: t('状态'),
                  options: filterOptions(statusLabels),
                  single: true,
                },
              ]),
          {
            columnId: 'category',
            title: t('告警类别'),
            options: filterOptions(categoryLabels),
            single: true,
          },
          {
            columnId: 'severity',
            title: t('严重程度'),
            options: filterOptions(severityLabels),
            single: true,
          },
        ]}
      />
      {queue.isError ? (
        <ApiFailure error={queue.error} onRetry={() => void queue.refetch()} />
      ) : queue.isPending ? (
        <Skeleton className='h-56' aria-label={t('正在加载案件')} />
      ) : (
        <div className='space-y-3' aria-busy={queue.isFetching}>
          <DataTableRows
            table={table}
            label={t(copy[path].title)}
            empty={t('没有符合条件的案件。')}
          />
          <p className='text-xs text-muted-foreground' aria-live='polite'>
            {t('共 {count} 条 · 排序仅用于当前页', {
              count: queue.data.totalItems,
            })}
          </p>
          <DataTablePagination table={table} />
        </div>
      )}
    </section>
  )
}
