import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const tables = ['daily','history','cinema','treasure','future'];
function authorized(req: NextRequest) {
 const secret=process.env.WORLD_SESSION_SECRET;
 const [expiry,sig,extra]=(req.cookies.get('world_session')?.value||'').split('.');
 if(!secret||extra!==undefined||!/^\d+$/.test(expiry)||Number(expiry)<=Date.now()||!sig||! /^[a-f0-9]{64}$/.test(sig)) return false;
 return timingSafeEqual(Buffer.from(sig),Buffer.from(createHmac('sha256',secret).update(expiry).digest('hex')));
}
function db(){return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}})}
function reply(data:unknown,status=200){return NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}})}
function uuid(type:string,id:string){if(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return id;const h=createHash('sha256').update(type+':'+id).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;}
export async function GET(req:NextRequest){
 if(!authorized(req))return reply({error:'请重新登录'},401);
 const type=req.nextUrl.searchParams.get('type')||'';if(!tables.includes(type))return reply({error:'无效分类'},400);
 try{const {data,error}=await db().from(type).select('*').is('deleted_at',null).order('created_at',{ascending:false});if(error)throw error;
 return reply(data.map(x=>({id:x.id,title:x.title,text:x.description||'',date:x.event_date||x.watched_date||x.target_date||'',photo:x.image_url||'',tag:x.mood||'',rating:x.rating||5,done:!!x.completed})));}catch(e){console.error('Memory read failed',e);return reply({error:'数据库读取失败'},500);}
}
export async function POST(req:NextRequest){
 if(!authorized(req))return reply({error:'请重新登录'},401);
 if(req.headers.get('origin')!==req.nextUrl.origin)return reply({error:'无效请求来源'},403);
 try{const {type,action,item,id}=await req.json();if(!tables.includes(type))return reply({error:'无效分类'},400);
 const client=db();let result;
 if(action==='delete'||action==='toggle'){if(typeof id!=='string')return reply({error:'无效编号'},400);if(action==='toggle'&&(type!=='future'||typeof item?.done!=='boolean'))return reply({error:'无效操作'},400);
 result=await client.from(type).update(action==='delete'?{deleted_at:new Date().toISOString()}:{completed:item.done,updated_at:new Date().toISOString()}).eq('id',uuid(type,id)).is('deleted_at',null).select('id').single();
 }else if(action==='add'||action==='import'){
 if(!item||typeof item.id!=='string'||typeof item.title!=='string'||!item.title.trim()||item.title.length>500)return reply({error:'无效记录'},400);
 const photo=typeof item.photo==='string'?item.photo:'';if(photo&&(photo.length>2800000||!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(photo)))return reply({error:'图片格式或大小不支持'},400);
 const row:Record<string,unknown>={id:uuid(type,item.id),title:item.title,description:String(item.text||'').slice(0,50000),image_url:photo||null};
 if(type==='future')row.completed=!!item.done;else row[type==='cinema'?'watched_date':'event_date']=item.date||null;
 if(type==='daily')row.mood=String(item.tag||'');if(type==='cinema')row.rating=Math.max(1,Math.min(5,Number(item.rating)||5));
 result=action==='import'?await client.from(type).upsert(row,{onConflict:'id',ignoreDuplicates:true}):await client.from(type).insert(row);
 }else return reply({error:'无效操作'},400);
 if(result.error)throw result.error;return reply({ok:true});
 }catch(e){console.error('Memory write failed',e);return reply({error:'数据库保存失败'},500);}
}
