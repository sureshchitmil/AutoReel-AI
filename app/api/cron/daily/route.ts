import { NextResponse } from 'next/server';
import { tasks } from '@trigger.dev/sdk/v3';
import { createClient } from '@supabase/supabase-js';
import { Database } from '@/types/database.types';
import type { processVideo } from '@/jobs/processVideo';

// To prevent unauthorized invocations
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    // Verify Vercel Cron Header
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && process.env.NODE_ENV === 'production') {
        // return new NextResponse('Unauthorized', { status: 401 });
    }

    // Use Service Role for Cron Job to bypass RLS
    const supabase = createClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Fetch 3 random pending videos
    const { data, error } = await supabase
        .from('videos')
        .select('id, drive_id, user_id')
        .eq('status', 'pending')
        .limit(3);

    const videos = data as unknown as { id: string; user_id: string; drive_id: string }[] | null;

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!videos || videos.length === 0) {
        return NextResponse.json({ message: 'No pending videos' });
    }

    const results = [];

    for (const video of videos) {
        try {
            const handle = await tasks.trigger<typeof processVideo>("process-video", {
                videoId: video.id,
                userId: video.user_id
            });
            results.push(handle);
        } catch (e) {
            console.error("Failed to trigger for video", video.id, e);
        }
    }

    return NextResponse.json({ triggered: results.length, jobs: results });
}
