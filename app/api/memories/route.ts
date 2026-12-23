import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const tables = ['daily','history','cinema','treasure','future'];
const photoPattern = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const totalPhotoLimit = 3_500_000;

function authorized(req: NextRequest) {
  const secret = process.env.WORLD_SESSION_SECRET;
  const [expiry,sig,extra] = (req.cookies.get('world_session')?.value || '').split('.');
  if (!secret || extra !== undefined || !/^\d+$/.test(expiry) || Number(expiry) <= Date.now() || !sig || !/^[a-f0-9]{64}$/.test(sig)) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(createHmac('sha256',secret).update(expiry).digest('hex')));
}
function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {auth:{persistSession:false,autoRefreshToken:false}});
}
function reply(data: unknown,status=200) {
  return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
}
function uuid(type:string,id:string) {
  if (/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)) return id;
  const h=createHash('sha256').update(type+':'+id).digest('hex');
  return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;
}
function gallery(row: Record<string,unknown>): string[] {
  const photos = Array.isArray(row.photos) ? row.photos.filter((p): p is string => typeof p === 'string' && photoPattern.test(p)).slice(0,6) : [];
  if (photos.length) return photos;
  return typeof row.image_url === 'string' && photoPattern.test(row.image_url) ? [row.image_url] : [];
}
function movie(row: Record<string,unknown>) {
  return {id:row.id,title:row.title,text:row.description||'',date:row.watched_date||'',rating:row.rating??5};
}
export async function GET(req:NextRequest) {
  if (!authorized(req)) return reply({error:'请重新登录'},401);
  const type=req.nextUrl.searchParams.get('type')||'';
  if (!tables.includes(type)) return reply({error:'无效分类'},400);
  try {
    const client=db();
    const id=req.nextUrl.searchParams.get('id');
    const view=req.nextUrl.searchParams.get('view');
    if (type==='cinema' && id) {
      const {data,error}=await client.from(type).select('*').eq('id',uuid(type,id)).is('deleted_at',null).maybeSingle();
      if(error) throw error;
      if(!data) return reply({error:'记录不存在'},404);
      const photos=gallery(data);
      const index=req.nextUrl.searchParams.get('image');
      if(index!==null) {
        if(!/^[0-5]$/.test(index)||!photos[Number(index)]) return reply({error:'图片不存在'},404);
        const [header,base64]=photos[Number(index)].split(',');
        return new NextResponse(new Uint8Array(Buffer.from(base64,'base64')), {
          headers:{'Content-Type':header.slice(5,-7),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
        });
      }
      return reply({...movie(data),photos});
    }
    const {data,error}=await client.from(type).select('*').is('deleted_at',null).order('created_at',{ascending:false});
    if(error) throw error;
    if(type==='cinema' && view==='summary') return reply(data.map(x=>({...movie(x),photoCount:gallery(x).length})));
    // Keep the original shared app.js / editor response compatible.
    return reply(data.map(x=>({id:x.id,title:x.title,text:x.description||'',date:x.event_date||x.watched_date||x.target_date||'',photo:x.image_url||'',tag:x.mood||'',rating:x.rating??5,done:!!x.completed})));
  } catch(e) {
    console.error('Memory read failed',e);
    return reply({error:'数据库读取失败'},500);
  }
}
export async function POST(req:NextRequest) {
  if(!authorized(req)) return reply({error:'请重新登录'},401);
  if(req.headers.get('origin')!==req.nextUrl.origin) return reply({error:'无效请求来源'},403);
  try {
    const {type,action,item,id}=await req.json();
    if(!tables.includes(type)) return reply({error:'无效分类'},400);
    const client=db();
    let result;
    if(action==='delete'||action==='toggle') {
      if(typeof id!=='string') return reply({error:'无效编号'},400);
      if(action==='toggle'&&(type!=='future'||typeof item?.done!=='boolean')) return reply({error:'无效操作'},400);
      result=await client.from(type).update(action==='delete'?{deleted_at:new Date().toISOString()}:{completed:item.done,updated_at:new Date().toISOString()}).eq('id',uuid(type,id)).is('deleted_at',null).select('id').single();
    } else if(action==='add'||action==='import'||(action==='edit'&&type==='cinema')) {
      if(!item||typeof item.id!=='string'||typeof item.title!=='string'||!item.title.trim()||item.title.length>500) return reply({error:'无效记录'},400);
      const row:Record<string,unknown>={title:item.title.trim(),description:String(item.text||'').slice(0,50000)};
      if(type==='future') row.completed=!!item.done;
      else row[type==='cinema'?'watched_date':'event_date']=item.date||null;
      if(type==='daily') row.mood=String(item.tag||'');
      if(type==='cinema') row.rating=Math.max(1,Math.min(5,Math.round(Number(item.rating)||5)));
      if(type==='cinema' && item.photos!==undefined) {
        const photos:unknown=item.photos;
        if(!Array.isArray(photos)||photos.length>6||photos.some(p=>typeof p!=='string'||p.length>2_800_000||!photoPattern.test(p))||photos.reduce((n,p)=>n+p.length,0)>totalPhotoLimit)
          return reply({error:'最多六张有效图片，总大小不能超过限制'},400);
        row.photos=photos;
        row.image_url=photos[0]||null;
      } else if(action!=='edit'||item.photo!==undefined) {
        const photo=typeof item.photo==='string'?item.photo:'';
        if(photo&&(photo.length>2_800_000||!photoPattern.test(photo))) return reply({error:'图片格式或大小不支持'},400);
        row.image_url=photo||null;
        if(type==='cinema') row.photos=photo?[photo]:[];
      }
      if(action==='edit') {
        if(typeof id!=='string'||id!==item.id) return reply({error:'无效编号'},400);
        result=await client.from(type).update({...row,updated_at:new Date().toISOString()}).eq('id',uuid(type,id)).is('deleted_at',null).select('id').single();
      } else {
        row.id=uuid(type,item.id);
        result=action==='import'?await client.from(type).upsert(row,{onConflict:'id',ignoreDuplicates:true}):await client.from(type).insert(row);
      }
    } else return reply({error:'无效操作'},400);
    if(result.error) throw result.error;
    return reply({ok:true});
  } catch(e) {
    console.error('Memory write failed',e);
    return reply({error:'数据库保存失败'},500);
  }
}
