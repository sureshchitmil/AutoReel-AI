import { NextResponse } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url)
    const code = searchParams.get('code')
    // if "next" is in param, use it as the redirect URL
    const next = searchParams.get('next') ?? '/dashboard'

    if (code) {
        const cookieStore = await cookies()
        const supabase = createServerClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            {
                cookies: {
                    get(name: string) {
                        return cookieStore.get(name)?.value
                    },
                    set(name: string, value: string, options: CookieOptions) {
                        cookieStore.set({ name, value, ...options })
                    },
                    remove(name: string, options: CookieOptions) {
                        cookieStore.set({ name, value: '', ...options })
                    },
                },
            }
        )

        const { data, error } = await supabase.auth.exchangeCodeForSession(code)

        if (!error && data.session) {
            // Store provider tokens if present
            const session = data.session
            // Note: provider_token and provider_refresh_token are only available on initial sign-in/link
            if (session.provider_token) {
                const cookieStore = await cookies()
                const pendingChannel = cookieStore.get('pending_channel_link')?.value
                const provider = session.user.app_metadata.provider || 'google'

                const upsertData: any = {
                    user_id: session.user.id,
                    provider: provider,
                    access_token: session.provider_token,
                    refresh_token: session.provider_refresh_token,
                    expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
                    updated_at: new Date().toISOString(),
                    channel_id: pendingChannel || null // Use channel from cookie or null
                }

                // If channel is present, we upsert based on the new composite key
                // Note: onConflict checks the *constraint name* or *columns*
                // Since we have a unique index on (user_id, provider, channel_id), we can trigger on that.
                // However, standard SQL "ON CONFLICT (cols)" requires those cols to be NOT NULL or strictly matching the index.
                // For nullable channel_id, it is trickier. 
                // Strategy: Try to delete logical duplicate first or just standard upsert.

                // Let's rely on supabase upsert matching logic.
                // If we pass explicit columns to onConflict, Supabase/PostgREST typically handles the "DO UPDATE".
                // But with nullable columns, implicit matching is safer if we just use ID (which we don't have).
                // "onConflict" param in JS client usually takes column names.

                await supabase.from('integrations').upsert(upsertData, {
                    onConflict: 'user_id, provider, channel_id',
                    ignoreDuplicates: false
                })

                // Clean up cookie
                cookieStore.delete('pending_channel_link')
            }
        }
    }

    // URL to redirect to after sign in process completes
    return NextResponse.redirect(`${origin}${next}`)
}
