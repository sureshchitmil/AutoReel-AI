'use client'

import { useState } from 'react'
import { useChannel } from './ChannelLayout'
import { Plus, LayoutGrid, Settings, LogOut, Tv } from 'lucide-react'
import { createClient } from '@/utils/supabase'
import { useRouter } from 'next/navigation'

export default function Sidebar() {
    const { channels, selectedChannel, setSelectedChannel, refreshChannels } = useChannel()
    const router = useRouter()
    const supabase = createClient()
    const [isCreating, setIsCreating] = useState(false)
    const [newChannelName, setNewChannelName] = useState("")

    const [collapsed, setCollapsed] = useState(false)

    const handleCreateChannel = async (e: React.FormEvent) => {
        // ... previous Create logic ...
        e.preventDefault()
        if (!newChannelName.trim()) {
            setIsCreating(false)
            return
        }

        const res = await fetch('/api/channels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newChannelName, platform: 'general' })
        })

        if (res.ok) {
            await refreshChannels()
            setNewChannelName("")
            setIsCreating(false)
        } else {
            alert("Failed to create channel")
        }
    }

    const handleSignOut = async () => {
        await supabase.auth.signOut()
        router.push('/login')
    }

    // Generate initials for icon
    const getInitials = (name: string) => name.substring(0, 2).toUpperCase();

    return (
        <div className={`${collapsed ? 'w-16' : 'w-64'} bg-white border-r border-gray-200 h-screen flex flex-col transition-all duration-300`}>
            <div className={`p-4 border-b border-gray-100 flex items-center ${collapsed ? 'justify-center' : 'justify-between'}`}>
                {!collapsed && (
                    <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent truncate">
                        AutoReel
                    </h1>
                )}
                <button onClick={() => setCollapsed(!collapsed)} className="p-1.5 hover:bg-gray-100 rounded text-gray-500">
                    {collapsed ? <LayoutGrid size={20} /> : <div className="text-xs border px-1 rounded">{'<<'}</div>}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-6">
                <div>
                    {!collapsed && (
                        <div className="flex justify-between items-center mb-2 px-2">
                            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Channels</h2>
                            <button onClick={() => setIsCreating(true)} className="p-1 hover:bg-gray-100 rounded text-blue-600">
                                <Plus size={14} />
                            </button>
                        </div>
                    )}
                    {collapsed && (
                        <div className="flex justify-center mb-2">
                            <button onClick={() => setIsCreating(true)} className="p-2 bg-blue-50 text-blue-600 rounded-full hover:bg-blue-100">
                                <Plus size={16} />
                            </button>
                        </div>
                    )}

                    <div className="space-y-1">
                        {isCreating && !collapsed && (
                            <form onSubmit={handleCreateChannel} className="px-2 mb-2 flex items-center gap-1">
                                <input
                                    autoFocus
                                    placeholder="Name..."
                                    className="w-full text-sm p-1 border rounded min-w-0"
                                    value={newChannelName}
                                    onChange={(e) => setNewChannelName(e.target.value)}
                                />
                                <button type="submit" className="p-1 text-green-600 hover:bg-green-50 rounded">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                </button>
                                <button type="button" onClick={() => setIsCreating(false)} className="p-1 text-red-600 hover:bg-red-50 rounded">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                                </button>
                            </form>
                        )}

                        {channels.map(channel => (
                            <button
                                key={channel.id}
                                onClick={() => setSelectedChannel(channel)}
                                title={channel.name} // Tooltip for collapsed state
                                className={`w-full flex items-center gap-3 px-2 py-2 rounded-md transition-colors ${selectedChannel?.id === channel.id
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'text-gray-600 hover:bg-gray-50'
                                    } ${collapsed ? 'justify-center' : ''}`}
                            >
                                <div className={`flex items-center justify-center rounded-full bg-indigo-100 text-indigo-600 font-bold text-xs shrink-0 ${collapsed ? 'w-8 h-8' : 'w-8 h-8'}`}>
                                    {getInitials(channel.name)}
                                </div>
                                {!collapsed && <span className="text-sm font-medium truncate">{channel.name}</span>}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    {!collapsed && <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 px-2">Menu</h2>}
                    <div className="space-y-1">
                        <button onClick={() => router.push('/dashboard')} className={`w-full flex items-center gap-3 px-2 py-2 rounded-md text-sm text-gray-600 hover:bg-gray-50 ${collapsed ? 'justify-center' : ''}`}>
                            <LayoutGrid size={20} /> {!collapsed && "Dashboard"}
                        </button>
                        <button onClick={() => router.push('/dashboard/settings')} className={`w-full flex items-center gap-3 px-2 py-2 rounded-md text-sm text-gray-600 hover:bg-gray-50 ${collapsed ? 'justify-center' : ''}`}>
                            <Settings size={20} /> {!collapsed && "Settings"}
                        </button>
                    </div>
                </div>
            </div>

            <div className={`p-4 border-t border-gray-100 ${collapsed ? 'flex justify-center' : ''}`}>
                <button onClick={handleSignOut} title="Sign Out" className="flex items-center gap-2 px-2 py-2 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors w-full">
                    <LogOut size={20} /> {!collapsed && "Sign Out"}
                </button>
            </div>
        </div>
    )
}
