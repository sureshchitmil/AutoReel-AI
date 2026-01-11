'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { createClient } from '@/utils/supabase'

interface Channel {
    id: string
    name: string
    platform?: string
}

interface ChannelContextType {
    channels: Channel[]
    selectedChannel: Channel | null
    setSelectedChannel: (channel: Channel) => void
    refreshChannels: () => Promise<void>
    loading: boolean
}

const ChannelContext = createContext<ChannelContextType | undefined>(undefined)

export function ChannelProvider({ children }: { children: ReactNode }) {
    const [channels, setChannels] = useState<Channel[]>([])
    const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null)
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    const fetchChannels = async () => {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) return

        const res = await fetch('/api/channels')
        if (res.ok) {
            const data = await res.json()
            setChannels(data)
            // Default to first channel if none selected
            if (data.length > 0 && !selectedChannel) {
                // Try to restore from local storage?
                const saved = localStorage.getItem('selectedChannelId')
                const found = data.find((c: any) => c.id === saved)
                setSelectedChannel(found || data[0])
            }
        }
        setLoading(false)
    }

    useEffect(() => {
        fetchChannels()
    }, [])

    const handleSelectChannel = (channel: Channel) => {
        setSelectedChannel(channel)
        localStorage.setItem('selectedChannelId', channel.id)
    }

    return (
        <ChannelContext.Provider value={{
            channels,
            selectedChannel,
            setSelectedChannel: handleSelectChannel,
            refreshChannels: fetchChannels,
            loading
        }}>
            {children}
        </ChannelContext.Provider>
    )
}

export function useChannel() {
    const context = useContext(ChannelContext)
    if (context === undefined) {
        throw new Error('useChannel must be used within a ChannelProvider')
    }
    return context
}
