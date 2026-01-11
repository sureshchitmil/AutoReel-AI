import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase-server';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const videoId = searchParams.get('videoId');

    if (!videoId) return NextResponse.json({ error: 'videoId required' }, { status: 400 });

    const supabase = await createClient();
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) return new NextResponse('Unauthorized', { status: 401 });

    const { data, error } = await supabase
        .from('job_logs')
        .select('*')
        .eq('video_id', videoId)
        .order('created_at', { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
}
