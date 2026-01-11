'use client'

import { createClient } from '@/utils/supabase'
// import { Button } from '@/components/ui/button'
import { LogIn } from 'lucide-react'

// Basic button implementation if 'ui/button' doesn't exist yet (I haven't installed shadcn)
function BaseButton({ children, onClick, className }: { children: React.ReactNode, onClick?: () => void, className?: string }) {
    return (
        <button
            onClick={onClick}
            className={`flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors ${className}`}
        >
            {children}
        </button>
    )
}

export default function AuthButton() {
    const handleLogin = async (provider: 'google' | 'facebook') => {
        const supabase = createClient()
        await supabase.auth.signInWithOAuth({
            provider,
            options: {
                redirectTo: `${location.origin}/auth/callback?next=/dashboard`,
                queryParams: {
                    access_type: 'offline',
                    prompt: 'consent',
                },
                scopes: provider === 'google'
                    ? 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/youtube.upload'
                    : 'pages_show_list,instagram_basic,instagram_content_publish' // approximate scopes
            },
        })
    }

    return (
        <div className="flex flex-col gap-4">
            <BaseButton onClick={() => handleLogin('google')}>
                <LogIn size={20} />
                Sign in with Google
            </BaseButton>
            <BaseButton onClick={() => handleLogin('facebook')} className="bg-blue-800 hover:bg-blue-900">
                <LogIn size={20} />
                Sign in with Facebook
            </BaseButton>
        </div>
    )
}
