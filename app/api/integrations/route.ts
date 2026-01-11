import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase-server'

export async function DELETE(request: Request) {
    try {
        const supabase = await createClient()
        const { data: { session } } = await supabase.auth.getSession()

        if (!session) {
            return new NextResponse('Unauthorized', { status: 401 })
        }

        const body = await request.json()
        const { provider, channelId } = body

        if (!provider || !channelId) {
            return NextResponse.json({ error: 'Provider and Channel ID are required' }, { status: 400 })
        }

        const { error } = await supabase
            .from('integrations')
            .delete()
            .eq('user_id', session.user.id)
            .eq('provider', provider)
            .eq('channel_id', channelId)

        if (error) {
            console.error('[API/Integrations] Delete Error:', error)
            return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true })
    } catch (e: any) {
        console.error('[API/Integrations] Critical Error:', e)
        return NextResponse.json({ error: e.message || 'Server Error' }, { status: 500 })
    }
}
