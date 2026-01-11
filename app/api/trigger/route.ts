import { NextResponse } from 'next/server';
import { tasks } from '@trigger.dev/sdk/v3';
import { createClient } from '@/utils/supabase-server';
import type { processVideo } from '@/jobs/processVideo';

export async function POST(request: Request) {
    const supabase = await createClient();
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    const body = await request.json();
    const { videoId } = body;

    const { data: video, error } = await supabase
        .from('videos')
        .select('*')
        .eq('id', videoId)
        .eq('user_id', session.user.id) // Security check
        .single();

    // cast to any to avoid TS error with single() inference
    const videoRecord = video as any;

    if (error || !video) {
        return NextResponse.json({ error: 'Video not found or access denied' }, { status: 404 });
    }

    try {
        const handle = await tasks.trigger<typeof processVideo>("process-video", {
            videoId: videoRecord.id,
            userId: videoRecord.user_id,
            driveId: videoRecord.drive_id
        });

        // Save runId to DB for cancellation
        await supabase
            .from('videos')
            .update({ run_id: handle.id, status: 'processing' }) // Also set status immediately to be responsive
            .eq('id', videoId);

        return NextResponse.json({ success: true, handle });
    } catch (e: any) {
        console.error("Trigger failed:", e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
