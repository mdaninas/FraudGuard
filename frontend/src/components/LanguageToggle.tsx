import { useApp } from '../providers/AppContext'
import type { Lang } from '../lib/i18n'
import { Segmented } from './Segmented'

const OPTIONS: { value: Lang; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'id', label: 'ID' },
]

export function LanguageToggle() {
  const { lang, setLang } = useApp()
  return <Segmented options={OPTIONS} value={lang} onChange={setLang} size="sm" />
}
