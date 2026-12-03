import { useMutation } from '@tanstack/react-query'
import { zodResolver } from '@hookform/resolvers/zod'
import { ShieldCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { PasswordInput } from '@/components/password-input'
import { ThemeSwitch } from '@/components/theme-switch'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { type SessionView } from '@/generated/riskcase-api'
import { apiCall, clients, signIn } from '@/lib/api'
import { ApiFailure } from '@/features/cases/api-failure'
import { LocaleSwitch } from '@/features/locale/locale-switch'
import { useLocale } from '@/features/locale/locale-provider'
import { AuthLayout } from './auth-layout'

export function SignIn({
  onSignedIn,
}: {
  onSignedIn: (value: SessionView) => void
}) {
  const { t } = useLocale()
  const schema = z.object({
    email: z.email(t('请输入有效的工作邮箱。')),
    password: z.string().min(1, t('请输入密码。')),
  })
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })
  const login = useMutation({
    mutationFn: async ({ email, password }: z.infer<typeof schema>) => {
      await signIn(email, password)
      return apiCall(() => clients.session.getSession())
    },
    onSuccess: onSignedIn,
  })

  return (
    <AuthLayout>
      <div className='absolute end-4 top-4 flex gap-1'>
        <LocaleSwitch />
        <ThemeSwitch />
      </div>
      <div className='space-y-5'>
        <div className='flex items-center justify-center gap-2 text-lg font-medium'>
          <ShieldCheck className='size-5' /> RiskCase
        </div>
        <Card className='gap-4'>
          <CardHeader>
            <CardTitle className='text-lg'>
              <h1>{t('登录风控工作台')}</h1>
            </CardTitle>
            <CardDescription>
              {t('使用已分配权限的内部账户继续。')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit((input) => login.mutate(input))}
                className='grid gap-4'
                noValidate
              >
                <FormField
                  control={form.control}
                  name='email'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('工作邮箱')}</FormLabel>
                      <FormControl>
                        <Input
                          type='email'
                          autoComplete='username'
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='password'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('密码')}</FormLabel>
                      <FormControl>
                        <PasswordInput
                          autoComplete='current-password'
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {login.isError && <ApiFailure error={login.error} />}
                <Button disabled={login.isPending} type='submit'>
                  {t(login.isPending ? '正在验证' : '安全登录')}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
        <p className='text-center text-xs text-muted-foreground'>
          {t('RiskCase 使用合成演示数据 · 不连接真实银行系统')}
        </p>
      </div>
    </AuthLayout>
  )
}
