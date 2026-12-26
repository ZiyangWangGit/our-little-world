import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// MULTI_PHOTO_API_V2

const tables = ['daily', 'history', 'cinema', 'treasure', 'future'];

const photoTables = ['daily', 'history', 'cinema', 'treasure'];

const photoPattern =
    /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

const totalPhotoLimit = 3_500_000;


// 登录验证
function authorized(req: NextRequest) {
    const secret = process.env.WORLD_SESSION_SECRET;

    const [expiry, sig, extra] = (
        req.cookies.get('world_session')?.value || ''
    ).split('.');

    if (
        !secret ||
        extra !== undefined ||
        !/^\d+$/.test(expiry) ||
        Number(expiry) <= Date.now() ||
        !sig ||
        !/^[a-f0-9]{64}$/.test(sig)
    ) {
        return false;
    }

    return timingSafeEqual(
        Buffer.from(sig),
        Buffer.from(
            createHmac('sha256', secret)
                .update(expiry)
                .digest('hex')
        )
    );
}


// 数据库连接
function db() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SECRET_KEY ||
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false
            }
        }
    );
}


// 返回 JSON
function reply(data: unknown, status = 200) {
    return NextResponse.json(data, {
        status,
        headers: {
            'Cache-Control': 'no-store'
        }
    });
}


// UUID
function uuid(type: string, id: string) {
    if (
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
    ) {
        return id;
    }

    const h = createHash('sha256')
        .update(type + ':' + id)
        .digest('hex');

    return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}


// 获取多张照片
function gallery(row: Record<string, unknown>): string[] {
    const photos = Array.isArray(row.photos)
        ? row.photos
            .filter(
                (p): p is string =>
                    typeof p === 'string' &&
                    photoPattern.test(p)
            )
            .slice(0, 6)
        : [];

    if (photos.length) {
        return photos;
    }

    // 兼容原来的单张照片
    return typeof row.image_url === 'string' &&
        photoPattern.test(row.image_url)
        ? [row.image_url]
        : [];
}


// 通用记录格式
function memory(row: Record<string, unknown>) {
    return {
        id: row.id,
        title: row.title,
        text: row.description || '',
        date:
            row.event_date ||
            row.watched_date ||
            row.target_date ||
            '',
        tag: row.mood || '',
        rating: row.rating ?? 5,
        done: !!row.completed
    };
}


// ==================== GET ====================

export async function GET(req: NextRequest) {
    if (!authorized(req)) {
        return reply({ error: '请重新登录' }, 401);
    }

    const type = req.nextUrl.searchParams.get('type') || '';

    if (!tables.includes(type)) {
        return reply({ error: '无效分类' }, 400);
    }

    try {
        const client = db();

        const id = req.nextUrl.searchParams.get('id');
        const view = req.nextUrl.searchParams.get('view');
        const index = req.nextUrl.searchParams.get('image');

        // 读取单条记录
        if (photoTables.includes(type) && id) {
            const { data, error } = await client
                .from(type)
                .select('*')
                .eq('id', uuid(type, id))
                .is('deleted_at', null)
                .maybeSingle();

            if (error) throw error;

            if (!data) {
                return reply({ error: '记录不存在' }, 404);
            }

            const photos = gallery(data);

            // 读取单张图片
            if (index !== null) {
                if (
                    !/^[0-5]$/.test(index) ||
                    !photos[Number(index)]
                ) {
                    return reply({ error: '图片不存在' }, 404);
                }

                const [header, base64] =
                    photos[Number(index)].split(',');

                return new NextResponse(
                    new Uint8Array(
                        Buffer.from(base64, 'base64')
                    ),
                    {
                        headers: {
                            'Content-Type': header.slice(5, -7),
                            'Cache-Control': 'private, no-store',
                            'X-Content-Type-Options': 'nosniff'
                        }
                    }
                );
            }

            // 返回单条记录对象和全部照片
            return reply({
                ...memory(data),
                photos
            });
        }

        // 读取全部未删除记录
        const { data, error } = await client
            .from(type)
            .select('*')
            .is('deleted_at', null)
            .order('created_at', {
                ascending: false
            });

        if (error) throw error;

        // 多照片摘要
        if (
            photoTables.includes(type) &&
            view === 'summary'
        ) {
            return reply(
                data.map(x => ({
                    ...memory(x),
                    photoCount: gallery(x).length
                }))
            );
        }

        // 兼容旧版页面
        return reply(
            data.map(x => ({
                ...memory(x),
                photo: x.image_url || ''
            }))
        );

    } catch (e) {
        console.error('Memory read failed', e);

        return reply({
            error: '数据库读取失败'
        }, 500);
    }
}


// ==================== POST ====================

export async function POST(req: NextRequest) {

    if (!authorized(req)) {
        return reply({ error: '请重新登录' }, 401);
    }

    if (
        req.headers.get('origin') !== req.nextUrl.origin
    ) {
        return reply({ error: '无效请求来源' }, 403);
    }

    try {
        const {
            type,
            action,
            item,
            id
        } = await req.json();

        if (!tables.includes(type)) {
            return reply({ error: '无效分类' }, 400);
        }

        const client = db();

        let result;

        // 删除及完成愿望
        if (
            action === 'delete' ||
            action === 'toggle'
        ) {

            if (
                typeof id !== 'string' ||
                !id.trim() ||
                id === 'undefined' ||
                id === 'null'
            ) {
                return reply({ error: '无效编号' }, 400);
            }

            if (
                action === 'toggle' &&
                (
                    type !== 'future' ||
                    typeof item?.done !== 'boolean'
                )
            ) {
                return reply({ error: '无效操作' }, 400);
            }

            result = await client
                .from(type)
                .update(
                    action === 'delete'
                        ? {
                            deleted_at:
                                new Date().toISOString()
                        }
                        : {
                            completed: item.done,
                            updated_at:
                                new Date().toISOString()
                        }
                )
                .eq('id', uuid(type, id))
                .is('deleted_at', null)
                .select('id')
                .single();
        }

        // 所有板块均支持添加、导入、编辑
        else if (
            action === 'add' ||
            action === 'import' ||
            action === 'edit'
        ) {

            if (
                !item ||
                typeof item.id !== 'string' ||
                !item.id.trim() ||
                item.id === 'undefined' ||
                item.id === 'null' ||
                typeof item.title !== 'string' ||
                !item.title.trim() ||
                item.title.length > 500
            ) {
                return reply({ error: '无效记录' }, 400);
            }

            const row: Record<string, unknown> = {
                title: item.title.trim(),
                description:
                    String(item.text || '').slice(0, 50000)
            };

            // 未来车站
            if (type === 'future') {
                // 编辑时保持原来的完成状态
                if (action !== 'edit') {
                    row.completed = !!item.done;
                }
            } else {
                row[
                    type === 'cinema'
                        ? 'watched_date'
                        : 'event_date'
                ] = item.date || null;
            }

            // 日常分类
            if (type === 'daily') {
                row.mood = String(item.tag || '');
            }

            // 电影评分
            if (type === 'cinema') {
                row.rating = Math.max(
                    1,
                    Math.min(
                        5,
                        Math.round(Number(item.rating) || 5)
                    )
                );
            }

            // 所有照片板块支持多张照片
            if (
                photoTables.includes(type) &&
                item.photos !== undefined
            ) {

                const photos: unknown = item.photos;

                if (
                    !Array.isArray(photos) ||
                    photos.length > 6 ||
                    photos.some(
                        p =>
                            typeof p !== 'string' ||
                            p.length > 2_800_000 ||
                            !photoPattern.test(p)
                    )
                ) {
                    return reply({
                        error: '照片格式不支持或超过六张'
                    }, 400);
                }

                const totalSize = photos.reduce(
                    (total, photo) =>
                        total + photo.length,
                    0
                );

                if (totalSize > totalPhotoLimit) {
                    return reply({
                        error: '照片总大小超过限制'
                    }, 400);
                }

                row.photos = photos;

                // 第一张作为封面
                row.image_url = photos[0] || null;
            }

            // 兼容以前的单张照片
            else if (
                action !== 'edit' ||
                item.photo !== undefined
            ) {

                const photo =
                    typeof item.photo === 'string'
                        ? item.photo
                        : '';

                if (
                    photo &&
                    (
                        photo.length > 2_800_000 ||
                        !photoPattern.test(photo)
                    )
                ) {
                    return reply({
                        error: '图片格式或大小不支持'
                    }, 400);
                }

                row.image_url = photo || null;

                if (photoTables.includes(type)) {
                    row.photos = photo ? [photo] : [];
                }
            }

            // 编辑记录
            if (action === 'edit') {

                if (
                    typeof id !== 'string' ||
                    id === 'undefined' ||
                    id === 'null' ||
                    id !== item.id
                ) {
                    return reply({
                        error: '无效编号'
                    }, 400);
                }

                result = await client
                    .from(type)
                    .update({
                        ...row,
                        updated_at:
                            new Date().toISOString()
                    })
                    .eq('id', uuid(type, id))
                    .is('deleted_at', null)
                    .select('id')
                    .single();
            }

            // 添加及导入记录
            else {
                row.id = uuid(type, item.id);

                result = action === 'import'
                    ? await client
                        .from(type)
                        .upsert(row, {
                            onConflict: 'id',
                            ignoreDuplicates: true
                        })
                    : await client
                        .from(type)
                        .insert(row);
            }

        } else {
            return reply({
                error: '无效操作'
            }, 400);
        }

        if (result.error) {
            throw result.error;
        }

        return reply({
            ok: true
        });

    } catch (e) {
        console.error('Memory write failed', e);

        return reply({
            error: '数据库保存失败'
        }, 500);
    }
}