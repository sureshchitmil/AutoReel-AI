import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase-server'

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
        return new NextResponse('Unauthorized', { status: 401 })
    }

    const { id } = params;

    const { error } = await supabase
        .from('videos')
        .delete()
        .eq('id', id)
        .eq('user_id', session.user.id); // Ensure ownership

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
}
