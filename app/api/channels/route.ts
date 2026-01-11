import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase-server'

export async function GET() {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
        return new NextResponse('Unauthorized', { status: 401 })
    }

    const { data, error } = await supabase
        .from('channels')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    return NextResponse.json(data)
}

export async function POST(request: Request) {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()

    if (!session) {
        return new NextResponse('Unauthorized', { status: 401 })
    }

    const body = await request.json()
    const { name, platform } = body

    if (!name) {
        return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const { data, error } = await supabase
        .from('channels')
        .insert({
            user_id: session.user.id,
            name,
            platform
        } as any)
        .select()
        .single()

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
}
