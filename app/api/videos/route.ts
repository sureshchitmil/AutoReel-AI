import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase-server'

export async function GET(request: Request) {
    try {
        const supabase = await createClient()
        const { data: { session } } = await supabase.auth.getSession()

        if (!session) {
            return new NextResponse('Unauthorized', { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const channelId = searchParams.get('channelId')

        console.log(`[API/Videos] Fetching for user ${session.user.id}, channel ${channelId || 'ALL'}`);

        let query = supabase
            .from('videos')
            .select('*')
            .eq('user_id', session.user.id)
            .order('created_at', { ascending: false });

        if (channelId) {
            query = query.eq('channel_id', channelId);
        }

        const { data, error } = await query;

        if (error) {
            console.error('[API/Videos] DB Error:', error);
            return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json(data)
    } catch (e: any) {
        console.error('[API/Videos] Critical Error:', e);
        return NextResponse.json({ error: e.message || 'Internal Server Error' }, { status: 500 })
    }
}

export async function POST(request: Request) {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
        return new NextResponse('Unauthorized', { status: 401 })
    }

    const body = await request.json()
    let { driveId, channelId } = body

    if (!channelId) {
        return NextResponse.json({ error: 'channelId is required' }, { status: 400 })
    }

    // 0. Check for Default Drive Folder if driveId missing
    if (!driveId) {
        const { data: channel } = await supabase.from('channels').select('settings').eq('id', channelId).single();
        if (channel?.settings?.drive_folder_id) {
            driveId = channel.settings.drive_folder_id;
        }
    }

    if (!driveId) {
        return NextResponse.json({ error: 'driveId is required (and no default set for channel)' }, { status: 400 })
    }

    // 1. Get Access Token (Channel specific first)
    const { data: channelTokens } = await supabase
        .from("integrations")
        .select("access_token")
        .eq("user_id", session.user.id)
        .eq("channel_id", channelId)
        .eq("provider", "google")
        .single();

    let accessToken = channelTokens?.access_token;

    // Fallback to global token
    if (!accessToken) {
        const { data: userTokens } = await supabase
            .from("integrations")
            .select("access_token")
            .eq("user_id", session.user.id)
            .is("channel_id", null)
            .eq("provider", "google")
            .single();
        accessToken = userTokens?.access_token;
    }

    if (!accessToken) {
        // As a last ditch effort, check if the user has ANY google token connected? 
        // Or strictly enforce channel/global fallback.
        return NextResponse.json({ error: 'Google Drive not connected for this channel (or globally)' }, { status: 400 })
    }

    try {
        const { getDriveFileMetadata, listVideosInFolder } = await import('@/utils/google-drive');

        // 2. Check Input Type
        const meta = await getDriveFileMetadata(driveId, accessToken);
        const videosToInsert = [];

        if (meta.mimeType === 'application/vnd.google-apps.folder') {
            // Bulk Import
            const files = await listVideosInFolder(driveId, accessToken);
            if (files.length === 0) {
                return NextResponse.json({ error: 'No videos found in folder' }, { status: 400 });
            }
            videosToInsert.push(...files.map(f => ({
                user_id: session.user.id,
                channel_id: channelId,
                drive_id: f.id,
                status: 'pending',
                metadata_json: { title: f.name }
            })));
        } else {
            // Single File
            videosToInsert.push({
                user_id: session.user.id,
                channel_id: channelId,
                drive_id: driveId,
                status: 'pending',
                metadata_json: { title: meta.name }
            });
        }

        // 3. Batch Insert
        const { data, error } = await supabase
            .from('videos')
            .insert(videosToInsert)
            .select();

        if (error) throw error;

        return NextResponse.json(data);

    } catch (e: any) {
        console.error("Video add error:", e);
        return NextResponse.json({ error: e.message }, { status: 500 })
    }
}
