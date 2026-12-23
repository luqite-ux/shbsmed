'use client'
import {useSiteLanguage} from '@/components/site-copy'
import {translateStatic} from '@/lib/i18n-locales'
export function SupplementText({en,zh}:{en:string;zh:string}){const {locale}=useSiteLanguage();return <>{translateStatic(locale,en,zh)}</>}
