import {getFeedbackArticles} from '@/lib/feedback-20261109'
import { getSupabaseClient } from "@/lib/supabase"
import sanitizeHtml from 'sanitize-html'
import {localized as localizeValue} from '@/lib/catalog-model.mjs'
import {currentLocale,siteLanguages} from '@/lib/locale'
export type Article={slug:string;title:string;excerpt:string;content:string;publishedAt:string;updatedAt:string;image?:string;category?:string}
const articleCategoryAliases:Record<string,string>= {industry:'industry',product:'product',company:'company','Industry News':'industry','Product News':'product','Company News':'company','Industry Updates':'industry','Product Updates':'product','Company Updates':'company','行业资讯':'industry','产品资讯':'product','企业资讯':'company','行业新闻':'industry','产品新闻':'product','企业新闻':'company'}
function articleCategory(article:any):string|undefined{
 const legacy=articleCategoryAliases[article.category_slug||article.category]
 if(legacy)return legacy
 const keys=Array.isArray(article.placement_keys)?article.placement_keys.map((key:unknown)=>String(key).toLowerCase()):[]
 for(const key of keys){
  const scoped=key.startsWith('news:')||key.startsWith('news/')?key.slice(5):key
  if(scoped==='company'||scoped==='corporate')return 'company'
  if(scoped==='industry'||scoped==='product')return scoped
 }
 return 'industry'
}
function sortByNewest(articles:Article[]):Article[]{
 return articles.slice().sort((left,right)=>{
  const leftTime=Date.parse(left.publishedAt)
  const rightTime=Date.parse(right.publishedAt)
  if(Number.isNaN(leftTime)&&Number.isNaN(rightTime))return 0
  if(Number.isNaN(leftTime))return 1
  if(Number.isNaN(rightTime))return -1
  return rightTime-leftTime
 })
}
const CACHE_TTL_MS = 5 * 60 * 1000
const ARTICLE_LIST_SELECT = 'id,slug,category_slug,placement_keys,title,title_en,title_i18n,excerpt,excerpt_en,excerpt_i18n,featured_image,published_at,created_at,updated_at,sort_order'
const ARTICLE_DETAIL_SELECT = `${ARTICLE_LIST_SELECT},content,content_en,content_i18n`
const articleCache = new Map<string, { value: any[]; expiresAt: number }>()
const articleInflight = new Map<string, Promise<any[]>>()

async function fetchPublishedArticleRows(tenant: string, db: NonNullable<ReturnType<typeof getSupabaseClient>>) {
 const key = `articles:${tenant}`
 const now = Date.now()
 const hit = articleCache.get(key)
 if (hit && hit.expiresAt > now) return hit.value
 const inflight = articleInflight.get(key)
 if (inflight) return inflight
 const p = (async () => {
  const {data,error}=await db.from('articles').select(ARTICLE_LIST_SELECT).eq('tenant_id',tenant).eq('is_published',true).order('sort_order').order('published_at',{ascending:false,nullsFirst:false}).order('id')
  if(error)throw new Error('Updates service is unavailable')
  const rows = data || []
  articleCache.set(key, { value: rows, expiresAt: Date.now() + CACHE_TTL_MS })
  return rows
 })().finally(() => articleInflight.delete(key))
 articleInflight.set(key, p)
 return p
}

function mapArticleRow(a:any,locale:string,localized:(v:unknown,r:string)=>any):Article{
 return {slug:a.slug,category:articleCategory(a),title:localized(a.title_i18n,locale)||a.title_en||a.title||'',excerpt:localized(a.excerpt_i18n,locale)||a.excerpt_en||a.excerpt||'',content:(a.content_i18n||a.content_en||a.content)?sanitizeHtml(localized(a.content_i18n,locale)||a.content_en||a.content||'',{allowedTags:sanitizeHtml.defaults.allowedTags.concat(['img']),allowedAttributes:{...sanitizeHtml.defaults.allowedAttributes,img:['src','alt','width','height','loading']},allowedSchemes:['https','mailto','tel'],allowProtocolRelative:false}):'',publishedAt:a.published_at||a.created_at,updatedAt:a.updated_at||a.published_at||a.created_at,image:a.featured_image||undefined}
}

export async function getPublishedArticles(language?:string):Promise<Article[]>{
 const locale=language||await currentLocale()
 const {defaultLocale}=await siteLanguages()
 const localized=(value:unknown,requested:string)=>localizeValue(value,requested,defaultLocale)
 const db=getSupabaseClient(),tenant=process.env.NEXT_PUBLIC_TENANT_ID
 if(!db||!tenant)return[]
 const data=await fetchPublishedArticleRows(tenant,db)
 const existing=data.map((a:any)=>mapArticleRow(a,locale,localized))
 const feedbackArticles=getFeedbackArticles(locale)
 const merged=(['preview','production'].includes(process.env.VERCEL_ENV ?? ''))?[...feedbackArticles,...existing.filter((a:Article)=>!feedbackArticles.some(p=>p.slug===a.slug))]:existing
 return sortByNewest(merged)
}
export async function getArticleBySlug(slug:string,language?:string){
 const locale=language||await currentLocale()
 const feedback=getFeedbackArticles(locale)
 if(['preview','production'].includes(process.env.VERCEL_ENV ?? '')){
  const hit=feedback.find(a=>a.slug===slug)
  if(hit)return hit
 }
 const db=getSupabaseClient(),tenant=process.env.NEXT_PUBLIC_TENANT_ID
 if(!db||!tenant)return undefined
 const {defaultLocale}=await siteLanguages()
 const localized=(value:unknown,requested:string)=>localizeValue(value,requested,defaultLocale)
 const {data,error}=await db.from('articles').select(ARTICLE_DETAIL_SELECT).eq('tenant_id',tenant).eq('is_published',true).eq('slug',slug).maybeSingle()
 if(error)throw new Error('Updates service is unavailable')
 return data?mapArticleRow(data,locale,localized):undefined
}
