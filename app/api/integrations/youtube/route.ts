import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase-server'
import { google } from 'googleapis'

export async function GET(request: Request) {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
        return new NextResponse('Unauthorized', { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const channelId = searchParams.get('channelId')

    if (!channelId) {
        return NextResponse.json({ error: 'channelId is required' }, { status: 400 })
    }

    // Fetch Access Token for this channel
    const { data: tokenData } = await supabase
        .from('integrations')
        .select('access_token')
        .eq('user_id', session.user.id)
        .eq('channel_id', channelId)
        .eq('provider', 'google')
        .single()

    if (!tokenData) {
        return NextResponse.json({ connected: false })
    }

    try {
        const auth = new google.auth.OAuth2()
        auth.setCredentials({ access_token: tokenData.access_token })
        const youtube = google.youtube({ version: 'v3', auth })

        const response = await youtube.channels.list({
            mine: true,
            part: ['snippet']
        })

        if (!response.data.items || response.data.items.length === 0) {
            return NextResponse.json({ connected: true, channelTitle: 'Unknown Channel' })
        }

        const snippet = response.data.items[0].snippet
        return NextResponse.json({
            connected: true,
            channelTitle: snippet?.title,
            channelThumbnail: snippet?.thumbnails?.default?.url
        })

    } catch (e: any) {
        console.error("YouTube API Error:", e)
        // If token is invalid, we might want to say connected: false, but let's just return error
        return NextResponse.json({ connected: true, error: 'Failed to fetch details invalid token?' })
    }
}
