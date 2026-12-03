import { AlertCircle } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/features/locale/locale-provider'
import { ApiError, errorMessage } from '@/lib/api-error'

const titles: Record<number, string> = {
  400: '请检查填写内容',
  401: '无法验证当前会话',
  403: '当前权限不允许此操作',
  409: '当前业务状态不允许此操作',
  503: '事务已回滚，请恢复原操作',
}

export function ApiFailure({
  error,
  onRetry,
}: {
  error: unknown
  onRetry?: () => void
}) {
  const { t } = useLocale()
  const status = error instanceof ApiError ? error.status : 0
  const stale = status === 412
  return (
    <Alert variant={stale ? 'default' : 'destructive'} role='alert'>
      <AlertCircle />
      <AlertTitle>
        {t(stale ? '记录已被其他窗口更新' : (titles[status] ?? '操作未能完成'))}
      </AlertTitle>
      <AlertDescription>
        <p>
          {t(
            stale
              ? '请刷新当前案件；尚未提交的草稿仍保存在本浏览器中。'
              : errorMessage(error)
          )}
        </p>
        {onRetry && (
          <Button
            variant='outline'
            size='sm'
            className='mt-2'
            onClick={onRetry}
          >
            {t(stale ? '刷新案件' : '重试')}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  )
}
