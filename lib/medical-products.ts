import {additionalComponents} from '@/lib/feedback-20261109'
import 'server-only'
import {cache} from 'react'
import {getSupabaseClient} from '@/lib/supabase'
import {localized as localizeValue,rfCategories,inCategoryBranch} from '@/lib/catalog-model.mjs'
import {currentLocale,siteLanguages} from '@/lib/locale'
import previewProducts from '@/lib/customer-preview-products.json'
import oemPreview from '@/lib/oem-preview-20261104.json'
import {translateStatic} from '@/lib/i18n-locales'

export type MedicalVariant={model:string;gauge:string;length:string;activeTip:string;color:string;moq:string}
export type MedicalProduct={slug:string;name:string;image:string;tipImage:string|null;description:string;overview:string;variants:MedicalVariant[]}
const previewNamesZh:Record<string,string>={
 'rf-electrode-set':'一次性使用射频电极及套管组合','rf-electrodes':'一次性使用射频探头',
 'straight-sharp-rf-cannulas':'一次性使用射频套管（直尖形）','curved-sharp-rf-cannulas':'一次性使用射频套管（弯尖形）',
 'curved-blunt-rf-cannulas':'一次性使用射频套管（弯钝形）','side-port-rf-cannulas':'一次性使用射频套管（侧孔弯尖形）',
 'quincke-spinal-needle':'一次性使用腰椎针（昆克针尖）','sprotte-spinal-needle':'一次性使用腰椎针（Sprotte 针尖）',
 'epidural-needle':'一次性使用硬膜外穿刺针（Tuohy 针尖）','combined-spinal-epidural-needle':'腰硬联合麻醉套针',
}
export const getMedicalProducts=cache(async(language?:string):Promise<MedicalProduct[]>=>{
 const requestedLocale=language||await currentLocale()
 if((['preview','production'].includes(process.env.VERCEL_ENV ?? '')))return [...oemPreview.map(p=>({slug:p.slug,name:translateStatic(requestedLocale,p.name,previewNamesZh[p.slug]),image:p.image,tipImage:p.detail,description:translateStatic(requestedLocale,p.description.join(' ')),overview:translateStatic(requestedLocale,p.description.join(' ')),variants:[]})),...previewProducts.map(p=>({slug:p.slug,name:translateStatic(requestedLocale,p.name,previewNamesZh[p.slug]),image:`/images/feedback-20261109/rf-${p.id}-card.webp`,tipImage:p.detail,description:translateStatic(requestedLocale,p.description.join(' ')),overview:translateStatic(requestedLocale,p.description.join(' ')),variants:p.rows.map((r,i)=>({model:r[0]||`pending-${i}`,gauge:p.id==='4.1'?r[3]:p.id==='4.2'?r[3]:r[3],length:p.id==='4.1'?r[5]:p.id==='4.2'?r[4]:r[4],activeTip:p.id==='4.1'?r[6]:p.id==='4.2'?'':r[5],color:'',moq:''}))}))]
 const locale=language||await currentLocale()
 const {defaultLocale}=await siteLanguages()
 const localized=(value:unknown,requested:string)=>localizeValue(value,requested,defaultLocale)
 const db=getSupabaseClient(),tenant=process.env.NEXT_PUBLIC_TENANT_ID
 if(!db||!tenant)throw new Error('Product service is not configured')
 const [{data:categories,error:categoryError},{data:products,error:productError}]=await Promise.all([
  db.from('product_categories').select('*').eq('tenant_id',tenant).eq('is_active',true).order('sort_order'),
  db.from('products').select('*').eq('tenant_id',tenant).eq('is_active',true).order('sort_order')
 ])
 if(categoryError||productError)throw new Error('Product service is unavailable')
 return rfCategories(categories||[]).map((c:any)=>({
  slug:c.slug,name:localized(c.name_i18n,locale)||c.name_en||c.name,
  description:localized(c.description_i18n,locale)||c.description||'',image:c.icon||(products||[]).find(p=>p.category_slug===c.slug)?.image_url||'',tipImage:c.extra_data?.tip_image||null,
  overview:(()=>{const product=(products||[]).find(p=>p.category_slug===c.slug);return String(localized(product?.overview_i18n,locale)||localized(product?.description_i18n,locale)||product?.description_en||product?.description||'').replace(/\.Used/g,'. Used').replace(/via RF electrode It/g,'via the RF electrode. It')})(),
  variants:(products||[]).filter(p=>p.category_slug===c.slug).map(p=>({
   model:p.model||p.extra_data?.product_id||p.slug,gauge:String(p.specs?.Gauge||''),length:String(p.specs?.['Effective length']||''),
   activeTip:String(p.specs?.['Active tip length']||''),color:String(p.specs?.['Gauge color']||'').replace(/\bPIink\b/g,'Pink'),moq:String(p.extra_data?.moq||'')
  }))
 })).filter((p:MedicalProduct)=>p.variants.length>0)
})
export const getOdmProducts=cache(async(language?:string)=>{
 const locale=language||await currentLocale()
 const {defaultLocale}=await siteLanguages()
 const localized=(value:unknown,requested:string)=>localizeValue(value,requested,defaultLocale)
 const db=getSupabaseClient(),tenant=process.env.NEXT_PUBLIC_TENANT_ID
 if(!db||!tenant)throw new Error('Product service is not configured')
 const {data,error}=await db.from('products').select('*').eq('tenant_id',tenant).eq('is_active',true).eq('category_slug','odm-products').order('sort_order')
 if(error)throw new Error('Product service is unavailable')
 const existing=(data||[]).map(p=>({slug:p.slug,name:localized(p.name_i18n,locale)||p.name,image:p.image_url,description:localized(p.description_i18n,locale)||p.description||''}))
 if((!['preview','production'].includes(process.env.VERCEL_ENV ?? '')))return existing
 const order=new Map(['ptc-needle','huber-needle','ultrasound-guided-puncture-needle','brain-irrigation-needle'].map((slug,index)=>[slug,index]))
 return existing.filter(p=>!/epidural|spinal|anesthesia/.test(p.slug)).sort((a,b)=>(order.get(a.slug)??order.size)-(order.get(b.slug)??order.size))
})
export const getContractComponents=cache(async(language?:string)=>{
 const locale=language||await currentLocale(),db=getSupabaseClient(),tenant=process.env.NEXT_PUBLIC_TENANT_ID
 const {defaultLocale}=await siteLanguages()
 const localized=(value:unknown,requested:string)=>localizeValue(value,requested,defaultLocale)
 if(!db||!tenant)throw new Error('Component service is not configured')
 const[{data:categories,error:categoryError},{data:products,error:productError}]=await Promise.all([
  db.from('product_categories').select('*').eq('tenant_id',tenant).eq('is_active',true).order('sort_order'),
  db.from('products').select('*').eq('tenant_id',tenant).eq('is_active',true).order('sort_order')
 ])
 if(categoryError||productError)throw new Error('Component service is unavailable')
 const groups=(categories||[]).filter(c=>inCategoryBranch(c,categories||[],'contract-components'))
 const existing=(products||[]).filter(p=>groups.some(g=>g.slug===p.category_slug)).map(p=>{const group=groups.find(g=>g.slug===p.category_slug)!;return{slug:p.slug,name:localized(p.name_i18n,locale)||p.name,image:p.image_url,description:localized(p.description_i18n,locale)||p.description||'',group:localized(group.name_i18n,locale)||group.name,application:typeof p.extra_data?.application_category==='string'?p.extra_data.application_category:undefined}})
 const refined=new Set(['triangular-echogenic-surface','mesh-echogenic-surface','matte-echogenic-surface','back-hole-tip','pencil-point','ball-tip-side-hole','flared-end','reduced-end','knurled-end'])
 return (['preview','production'].includes(process.env.VERCEL_ENV ?? ''))?[...existing.map(p=>({...p,image:refined.has(p.slug)?`/images/feedback-20261112/accessory-edges/${p.slug}.webp`:p.image,name:!locale.startsWith('zh')&&(p.application==='bone-marrow'||/bone.marrow/i.test(p.name))&&!p.name.includes('(Type I)')?p.name+' (Type I)':p.name})),...additionalComponents.map(c=>({...c,name:translateStatic(locale,c.name),group:translateStatic(locale,c.group)}))]:existing
})
