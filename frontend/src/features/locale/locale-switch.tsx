import { Languages } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useLocale } from './locale-provider'

export function LocaleSwitch() {
  const { locale, setLocale } = useLocale()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          aria-label={locale === 'en' ? 'Change language' : '切换语言'}
        >
          <Languages />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(value) => setLocale(value === 'zh' ? 'zh' : 'en')}
        >
          <DropdownMenuRadioItem value='en' lang='en'>
            English
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value='zh' lang='zh-CN'>
            简体中文
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
