import { getSupabaseClient } from "@/lib/supabase"
import type { Product, ProductFamily } from "@/lib/types"
const CACHE_TTL_MS = 5 * 60 * 1000
const PRODUCT_LIST_SELECT = 'slug,category_slug,model,name,name_en,name_i18n,description,description_en,description_i18n,image_url,specs,applications,applications_i18n,extra_data,sort_order'
const PRODUCT_DETAIL_SELECT = `${PRODUCT_LIST_SELECT},overview,overview_en,overview_i18n`
const CATEGORY_SELECT = 'slug,parent_id,name,name_en,name_i18n,description,description_en,description_i18n,icon,extra_data,sort_order'
const productsCache = new Map<string, { value: { products: Product[]; families: ProductFamily[] }; expiresAt: number }>()
const productsInflight = new Map<string, Promise<{ products: Product[]; families: ProductFamily[] }>>()

const pick=(v:any)=>typeof v==='string'?v:v?.en||Object.values(v||{}).find(Boolean)||''
export function mapProduct(row:any):Product{return{slug:row.slug,familySlug:row.category_slug,sku:row.extra_data?.product_id||row.slug,name:{en:pick(row.name_i18n)||row.name_en||row.name},summary:{en:pick(row.description_i18n)||row.description_en||row.description||''},description:{en:pick(row.overview_i18n)||row.overview_en||row.overview||pick(row.description_i18n)||row.description||''},image:row.image_url,gallery:(row.extra_data?.images||[row.image_url]).filter(Boolean),specs:Object.entries(row.specs||{}).map(([label,value])=>({label:{en:label},value:{en:String(value).replace(/\bPIink\b/g,'Pink')}})),applications:(Array.isArray(row.applications_i18n?.en)?row.applications_i18n.en:row.applications||[]).map((x:string)=>({en:x})),moq:row.extra_data?.moq||undefined,rawSpecifications:row.extra_data?.raw_specifications||undefined,rawDescription:row.extra_data?.raw_description||undefined,nameZh:row.extra_data?.name_zh||undefined,categoryZh:row.extra_data?.category_zh||undefined,categoryEn:row.extra_data?.category_en||undefined}}
export async function fetchProductsData():Promise<{products:Product[];families:ProductFamily[]}>{
 const db=getSupabaseClient(),tenant=process.env.NEXT_PUBLIC_TENANT_ID
 if(!db||!tenant)return{products:[],families:[]}
 const now=Date.now(),hit=productsCache.get(tenant)
 if(hit&&hit.expiresAt>now)return hit.value
 const inflight=productsInflight.get(tenant)
 if(inflight)return inflight
 const p=(async()=>{
  const[{data:rows,error},{data:cats,error:catError}]=await Promise.all([db.from('products').select(PRODUCT_LIST_SELECT).eq('tenant_id',tenant).eq('is_active',true).order('sort_order'),db.from('product_categories').select(CATEGORY_SELECT).eq('tenant_id',tenant).eq('is_active',true).order('sort_order')])
  if(error||catError)throw error||catError
  const products=(rows||[]).map(mapProduct),families=(cats||[]).map((c:any)=>({slug:c.slug,name:{en:pick(c.name_i18n)||c.name_en||c.name},shortDescription:{en:pick(c.description_i18n)||c.description_en||c.description||''},image:products.find(p=>p.familySlug===c.slug)?.image||'',productCount:products.filter(p=>p.familySlug===c.slug).length}))
  const value={products,families}
  productsCache.set(tenant,{value,expiresAt:Date.now()+CACHE_TTL_MS})
  return value
 })().finally(()=>productsInflight.delete(tenant))
 productsInflight.set(tenant,p)
 return p
}
export async function fetchProductBySlug(slug:string){
 const db=getSupabaseClient(),tenant=process.env.NEXT_PUBLIC_TENANT_ID
 if(!db||!tenant)return undefined
 const{data,error}=await db.from('products').select(PRODUCT_DETAIL_SELECT).eq('tenant_id',tenant).eq('is_active',true).eq('slug',slug).maybeSingle()
 if(error)throw error
 return data?mapProduct(data):undefined
}
