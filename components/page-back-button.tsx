'use client'

import {usePathname} from 'next/navigation'
import {ArrowLeft,ArrowUpToLine} from 'lucide-react'
import {useSiteLanguage} from '@/components/site-copy'
import {translateStatic} from '@/lib/i18n-locales'
import Link from '@/components/localized-link'

export function PageBackButton(){
 const pathname=usePathname(),{locale,defaultLocale}=useSiteLanguage()
 const bare=locale===defaultLocale?pathname:pathname.replace(new RegExp(`^/${locale}(?=/|$)`),'')||'/'
 if(bare.startsWith('/admin'))return null
 const detail=/^\/products\/([^/]+)\/?$/.exec(bare)
 if(detail){
  const series=/spinal|epidural/.test(detail[1])?'neuraxial-anesthesia':'rf-pain-therapy'
  const back=translateStatic(locale,'Back to series','返回系列')
  return <Link href={`/products?series=${series}`} className="page-back-button" aria-label={back} title={back}><ArrowLeft size={20} aria-hidden="true"/><span>{translateStatic(locale,'Back','返回')}</span></Link>
 }
 const label=translateStatic(locale,'Back to top','回顶部')
 function toTop(){
  if(document.querySelector('[role="dialog"]'))return
  window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 }
 return <button type="button" className="page-back-button" aria-label={label} title={label} onClick={toTop}><ArrowUpToLine size={20} aria-hidden="true"/><span>{translateStatic(locale,'Top','回顶部')}</span></button>
}
