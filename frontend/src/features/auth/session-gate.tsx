import { useEffect, useLayoutEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Outlet } from '@tanstack/react-router'
import {
  Archive,
  ClipboardCheck,
  FileClock,
  LayoutDashboard,
  ShieldCheck,
  Siren,
} from 'lucide-react'
import { AuthenticatedLayout } from '@/components/layout/authenticated-layout'
import { Main } from '@/components/layout/main'
import type { Workspace } from '@/components/layout/types'
import { WorkspaceHeader } from '@/components/layout/workspace-header'
import { Skeleton } from '@/components/ui/skeleton'
import {
  apiCall,
  clients,
  refreshAntiForgeryToken,
  setActiveUser,
  signOut,
  unauthorized,
} from '@/lib/api'
import { ApiFailure } from '@/features/cases/api-failure'
import { LocaleSwitch } from '@/features/locale/locale-switch'
import { useLocale } from '@/features/locale/locale-provider'
import { AuthLayout } from './auth-layout'
import { SignIn } from './sign-in'

const labels: Record<string, string> = {
  RiskAnalyst: '风控分析员',
  SeniorAnalyst: '高级分析员',
  RiskSupervisor: '风控主管',
  RiskAuditor: '审计只读',
}

export function SessionGate() {
  const { t } = useLocale()
  const client = useQueryClient()
  const session = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      try {
        return await apiCall(() => clients.session.getSession())
      } catch (error) {
        if (unauthorized(error)) return null
        throw error
      }
    },
    staleTime: 0,
    refetchOnWindowFocus: 'always',
  })
  const userId = session.isError ? null : (session.data?.id ?? null)

  useEffect(() => {
    function sessionChanged(event: StorageEvent) {
      if (event.key !== 'riskcase:session-change') return
      setActiveUser(null)
      client.clear()
      window.location.reload()
    }
    window.addEventListener('storage', sessionChanged)
    return () => window.removeEventListener('storage', sessionChanged)
  }, [client])

  useLayoutEffect(() => {
    setActiveUser(userId)
    return () => setActiveUser(null)
  }, [userId])

  const csrf = useQuery({
    queryKey: ['csrf', userId],
    queryFn: refreshAntiForgeryToken,
    enabled: userId !== null,
    staleTime: Infinity,
  })

  function clearBusinessCache() {
    client.removeQueries({
      predicate: (query) => query.queryKey[0] !== 'session',
    })
    client.getMutationCache().clear()
  }

  const logout = useMutation({
    mutationFn: async () => {
      setActiveUser(null)
      await client.cancelQueries({
        predicate: (query) => query.queryKey[0] !== 'session',
      })
      await signOut()
    },
    onSuccess: () => {
      client.setQueryData(['session'], null)
      clearBusinessCache()
    },
    onError: () => setActiveUser(userId),
  })

  if (session.isPending)
    return (
      <AuthLayout>
        <Skeleton
          className='mx-auto h-48 w-full max-w-sm'
          aria-label={t('正在连接风控服务')}
        />
      </AuthLayout>
    )
  if (session.isError)
    return (
      <AuthLayout>
        <div className='mx-auto w-full max-w-sm'>
          <ApiFailure
            error={session.error}
            onRetry={() => void session.refetch()}
          />
        </div>
      </AuthLayout>
    )
  if (!session.data)
    return (
      <SignIn
        onSignedIn={(value) => {
          clearBusinessCache()
          client.setQueryData(['session'], value)
        }}
      />
    )

  const workspace: Workspace = {
    name: 'RiskCase',
    description: t('金融风险调查'),
    icon: ShieldCheck,
    identity: {
      name: session.data.email,
      detail: session.data.roles
        .map((role) => t(labels[role] ?? role))
        .join(' · '),
    },
    groups: [
      {
        title: t('工作区'),
        items: [
          { title: t('总览'), url: '/', icon: LayoutDashboard },
          { title: t('风险告警队列'), url: '/queue', icon: Siren },
          { title: t('分配给我'), url: '/assigned', icon: ClipboardCheck },
          { title: t('等待复核'), url: '/review', icon: FileClock },
          { title: t('已结案记录'), url: '/resolved', icon: Archive },
        ],
      },
    ],
    signOut: {
      label: t('退出登录'),
      pending: logout.isPending,
      run: () => logout.mutate(),
    },
  }

  return (
    <AuthenticatedLayout workspace={workspace} key={userId}>
      <WorkspaceHeader signOut={workspace.signOut}>
        <LocaleSwitch />
      </WorkspaceHeader>
      <Main id='content' className='min-w-0'>
        {logout.isError && <ApiFailure error={logout.error} />}
        {csrf.isError && (
          <ApiFailure error={csrf.error} onRetry={() => void csrf.refetch()} />
        )}
        <Outlet />
      </Main>
    </AuthenticatedLayout>
  )
}
