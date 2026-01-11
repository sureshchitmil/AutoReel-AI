'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/utils/supabase'
import { useRouter } from 'next/navigation'
import { Plus, Youtube, Facebook, Play, Loader, Terminal, X, AlertCircle, LogOut } from 'lucide-react'
import { useChannel } from '@/components/ChannelLayout'
// import AuthButton from '@/components/auth-button' 

const Card = ({ children, className }: any) => <div className={`bg-white p-6 rounded-lg shadow ${className}`}>{children}</div>

export default function Dashboard() {
    const [videos, setVideos] = useState<any[]>([])
    const [localLoading, setLocalLoading] = useState(false) // Component specific loading
    const [integrations, setIntegrations] = useState<any[]>([])
    const [youtubeDetails, setYoutubeDetails] = useState<{ title?: string, thumb?: string } | null>(null) // NEW state
    const [expandedVideoId, setExpandedVideoId] = useState<string | null>(null)
    const [verifyDisconnect, setVerifyDisconnect] = useState<string | null>(null) // UI state for delete confirmation
    const [logs, setLogs] = useState<any[]>([])

    const router = useRouter()
    const supabase = createClient()
    const logIntervalRef = useRef<NodeJS.Timeout | null>(null)

    // Multi-Channel Context
    const { selectedChannel, loading: channelLoading } = useChannel()

    useEffect(() => {
        if (!channelLoading && selectedChannel) {
            fetchData(selectedChannel.id)
        }
    }, [selectedChannel, channelLoading])

    // Poll for updates (scoped to channel)
    useEffect(() => {
        const interval = setInterval(async () => {
            if (selectedChannel) {
                const resVideos = await fetch(`/api/videos?channelId=${selectedChannel.id}`)
                if (resVideos.ok) setVideos(await resVideos.json())
            }
        }, 5000);
        return () => clearInterval(interval);
    }, [selectedChannel]);

    // Poll logs when a video is expanded
    useEffect(() => {
        if (!expandedVideoId) {
            setLogs([])
            if (logIntervalRef.current) clearInterval(logIntervalRef.current)
            return
        }

        const fetchLogs = async () => {
            const res = await fetch(`/api/logs?videoId=${expandedVideoId}`)
            if (res.ok) setLogs(await res.json())
        }

        fetchLogs()
        logIntervalRef.current = setInterval(fetchLogs, 2000)

        return () => {
            if (logIntervalRef.current) clearInterval(logIntervalRef.current)
        }
    }, [expandedVideoId])

    const fetchData = async (channelId: string) => {
        setLocalLoading(true)
        try {
            const resVideos = await fetch(`/api/videos?channelId=${channelId}`)
            if (resVideos.ok) {
                setVideos(await resVideos.json())
            } else {
                const errText = await resVideos.text()
                console.error("Failed to fetch videos:", errText)
                // alert("Failed to load videos: " + errText) 
            }
        } catch (e) {
            console.error("Fetch error:", e)
        }

        const { data: { session } } = await supabase.auth.getSession()
        if (session) {
            // Fetch integrations for this channel specifically
            const { data: intData } = await supabase
                .from('integrations')
                .select('provider')
                .eq('user_id', session.user.id)
                .eq('channel_id', channelId) // Scoped

            if (intData) setIntegrations(intData)
            else setIntegrations([])

            // Fetch YouTube Details if connected
            if (intData?.some(i => i.provider === 'google')) {
                const ytRes = await fetch(`/api/integrations/youtube?channelId=${channelId}`)
                if (ytRes.ok) {
                    const ytData = await ytRes.json()
                    if (ytData.connected && ytData.channelTitle) {
                        setYoutubeDetails({ title: ytData.channelTitle, thumb: ytData.channelThumbnail })
                    } else {
                        setYoutubeDetails(null)
                    }
                }
            } else {
                setYoutubeDetails(null)
            }
        }
        setLocalLoading(false)
    }

    const handleAddVideo = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!selectedChannel) return alert("Select a channel first")

        const form = e.target as HTMLFormElement
        const input = form.elements.namedItem('driveId') as HTMLInputElement
        let driveId = input.value.trim()

        const urlMatch = driveId.match(/[-\w]{25,}/)
        if (urlMatch) driveId = urlMatch[0]

        const btn = form.querySelector('button')
        if (btn) btn.disabled = true;

        try {
            const res = await fetch('/api/videos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ driveId, channelId: selectedChannel.id }) // Pass Channel ID
            })

            if (!res.ok) {
                const err = await res.json()
                alert(`Error: ${err.error || 'Failed to add video'}`)
                return
            }

            form.reset()
            if (selectedChannel) await fetchData(selectedChannel.id)
        } catch (e: any) {
            alert(`Network error: ${e.message}`)
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    const handleTrigger = async (videoId: string) => {
        setExpandedVideoId(videoId);
        try {
            const res = await fetch('/api/trigger', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ videoId })
            });
            if (res.ok) {
                // alert("Process Started! 🚀");
            } else {
                const err = await res.json();
                alert("Failed to start: " + err.error);
            }
        } catch (e: any) {
            alert("Error: " + e.message);
        }
    }

    const isConnected = (provider: string) => integrations.some(i => i.provider === provider)

    // Helper to generate auth url with channel state
    const handleConnect = async (provider: 'google' | 'facebook') => {
        if (!selectedChannel) return;
        const { error } = await supabase.auth.signInWithOAuth({
            provider,
            options: {
                redirectTo: `${window.location.origin}/auth/callback`,
                queryParams: {
                    access_type: 'offline',
                    prompt: 'consent select_account',
                },
                scopes: 'https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/drive.file'
            }
        })
        if (error) alert(error.message)
    }

    const linkChannel = (provider: 'google' | 'facebook') => {
        if (!selectedChannel) return;
        // Setting a cookie so the callback handler knows which channel to link this token to
        document.cookie = `pending_channel_link=${selectedChannel.id}; path=/; max-age=600`;
        handleConnect(provider);
    }

    const unLinkChannel = async (provider: 'google' | 'facebook') => {
        if (!selectedChannel) return;

        const res = await fetch('/api/integrations', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ provider, channelId: selectedChannel.id })
        });

        if (res.ok) {
            setVerifyDisconnect(null); // Reset UI
            await fetchData(selectedChannel.id); // Refresh
        } else {
            const err = await res.json();
            alert(`Failed to disconnect: ${err.error || 'Unknown error'}`);
            console.error(err);
        }
    }

    // Polyfill confirm if needed or just use window.confirm directly in onclick
    const confirmed = (msg: string) => window.confirm(msg);

    const getStepState = (status: string, currentStep: string | null) => {
        const steps = ['queued', 'downloading', 'analyzing', 'editing', 'uploading_youtube', 'uploading_instagram', 'published'];
        if (status === 'published' || currentStep === 'completed') return 7;
        if (status === 'failed') return -1;
        if (!currentStep || currentStep === 'queued') return 1;
        const idx = steps.findIndex(s => currentStep.includes(s));
        return idx > -1 ? idx + 1 : 1;
    }

    if (channelLoading) return <div className="p-8 text-center flex items-center justify-center h-full text-gray-400">Loading Channels...</div>

    if (!selectedChannel) return (
        <div className="p-8 text-center flex flex-col items-center justify-center h-full">
            <h2 className="text-xl font-semibold mb-2">No Channel Selected</h2>
            <p className="text-gray-500 mb-6">Create or select a channel from the sidebar to get started.</p>
            <div className="text-sm text-blue-500">← Use the sidebar + button</div>
        </div>
    )

    return (
        <div className="p-8 space-y-8 max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-2">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">{selectedChannel.name}</h1>
                    <p className="text-sm text-gray-500">Manage videos and connections for this channel</p>
                </div>
            </div>

            <Card>
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-semibold">Channel Connections</h2>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                        Linked specific to this channel
                    </span>
                </div>

                <div className="flex gap-4">
                    {/* YouTube / Google Drive Connection */}
                    <div className={`flex flex-col gap-2 p-3 rounded border w-full max-w-sm transition-colors ${isConnected('google') ? 'bg-green-50 border-green-200' : 'bg-white hover:bg-gray-50'}`}>
                        <div className="flex justify-between items-start">
                            <div className="flex items-center gap-2">
                                <Youtube size={24} className={isConnected('google') ? 'text-green-600' : 'text-gray-400'} />
                                <div>
                                    <div className={`font-semibold ${isConnected('google') ? 'text-green-800' : 'text-gray-700'}`}>
                                        {isConnected('google') ? 'YouTube Connected' : 'YouTube & Drive'}
                                    </div>
                                    {isConnected('google') ? (
                                        youtubeDetails ? (
                                            <div className="flex items-center gap-2 mt-1">
                                                {youtubeDetails.thumb && <img src={youtubeDetails.thumb} alt="Avatar" className="w-6 h-6 rounded-full" />}
                                                <span className="text-xs font-medium text-gray-600">{youtubeDetails.title}</span>
                                            </div>
                                        ) : (
                                            <div className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                                                <Loader size={10} className="animate-spin" /> Fetching details...
                                            </div>
                                        )
                                    ) : (
                                        <div className="text-xs text-gray-400">Not connected</div>
                                    )}
                                </div>
                            </div>
                            {isConnected('google') && (
                                verifyDisconnect === 'google' ? (
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => unLinkChannel('google')}
                                            className="bg-red-600 text-white text-[10px] px-2 py-1 rounded hover:bg-red-700"
                                        >
                                            Confirm
                                        </button>
                                        <button
                                            onClick={() => setVerifyDisconnect(null)}
                                            className="text-gray-500 hover:text-gray-700 p-1"
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setVerifyDisconnect('google')}
                                        className="text-red-400 hover:text-red-600 p-1"
                                        title="Disconnect"
                                    >
                                        <X size={16} />
                                    </button>
                                )
                            )}
                        </div>

                        <div className="mt-2 pt-2 border-t border-green-100/50 flex gap-2">
                            {isConnected('google') ? (
                                <button onClick={() => linkChannel('google')} className="text-xs bg-white border border-green-200 text-green-700 px-3 py-1.5 rounded hover:bg-green-100 flex-1">
                                    Change Account
                                </button>
                            ) : (
                                <button onClick={() => linkChannel('google')} className="text-xs bg-black text-white px-3 py-1.5 rounded hover:bg-gray-800 flex-1">
                                    Connect Account
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Instagram / Facebook Connection (Placeholder for similar update) */}
                    <button onClick={() => linkChannel('facebook')} className={`flex items-center gap-2 px-4 py-2 rounded border transition-colors self-start ${isConnected('facebook') ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white hover:bg-gray-50 text-gray-700'}`}>
                        <Facebook size={20} className={isConnected('facebook') ? 'text-blue-600' : 'text-blue-600'} />
                        {isConnected('facebook') ? 'Instagram Connected' : 'Connect Instagram'}
                    </button>
                </div>
                <p className="text-xs text-gray-400 mt-2">
                    * Linking a new account will bind it specifically to <strong>{selectedChannel.name}</strong>.
                </p>
            </Card>

            <Card>
                <h2 className="text-xl font-semibold mb-4">Add New Video</h2>
                <form onSubmit={handleAddVideo} className="flex gap-4">
                    <input name="driveId" placeholder="Enter Google Drive File/Folder Link" className="flex-1 p-2 border rounded" required />
                    <button type="submit" className="bg-black text-white px-4 py-2 rounded hover:bg-gray-800 flex items-center gap-2">
                        <Plus size={16} /> Add to Queue
                    </button>
                </form>
            </Card>

            <div className="space-y-4">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                    Video Queue
                    {localLoading && <Loader size={16} className="animate-spin text-gray-400" />}
                </h2>

                {videos.length === 0 && !localLoading ? (
                    <div className="text-center text-gray-500 py-12 border-2 border-dashed rounded-lg bg-gray-50">
                        No videos in this channel yet. Add one above!
                    </div>
                ) : (
                    videos.map(video => {
                        const step = getStepState(video.status, video.current_step);
                        const isExpanded = expandedVideoId === video.id;

                        const handleDelete = async () => {
                            if (!confirm("Delete this video?")) return;
                            const res = await fetch(`/api/videos/${video.id}`, { method: 'DELETE' });
                            if (res.ok && selectedChannel) fetchData(selectedChannel.id);
                        }

                        return (
                            <Card key={video.id} className="flex flex-col gap-4 relative overflow-hidden transition-all">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="font-mono text-xs text-gray-400 mb-1">ID: {video.drive_id}</div>
                                        <h3 className="font-medium text-lg">
                                            {video.metadata_json?.title || 'Untitled Video'}
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Added: {new Date(video.created_at).toLocaleDateString()}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {(video.status === 'pending' || video.status === 'failed') && (
                                            <button onClick={() => handleTrigger(video.id)} className="flex items-center gap-1 text-xs text-white px-3 py-1.5 rounded shadow-sm bg-blue-600 hover:bg-blue-700">
                                                <Play size={12} /> {video.status === 'failed' ? 'RETRY' : 'PROCESS'}
                                            </button>
                                        )}
                                        {video.status === 'processing' && (
                                            <button onClick={async () => {
                                                if (!confirm("Stop this processing job?")) return;
                                                if (!video.run_id) {
                                                    alert("Cannot stop: No active Run ID found.");
                                                    return;
                                                }
                                                const res = await fetch('/api/trigger/cancel', {
                                                    method: 'POST',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    body: JSON.stringify({ runId: video.run_id })
                                                });
                                                if (res.ok) alert("Stop request sent.");
                                                else alert("Failed to stop.");
                                            }} className="flex items-center gap-1 text-xs text-white px-3 py-1.5 rounded shadow-sm bg-red-500 hover:bg-red-600">
                                                <Loader size={12} className="animate-spin" /> STOP
                                            </button>
                                        )}

                                        <button onClick={handleDelete} className="p-2 text-red-400 hover:bg-red-50 hover:text-red-600 rounded">
                                            <LogOut size={16} className="rotate-180" /> {/* Simulate delete icon */}
                                        </button>

                                        <button
                                            onClick={() => setExpandedVideoId(isExpanded ? null : video.id)}
                                            className={`p-2 rounded hover:bg-gray-100 ${isExpanded ? 'text-blue-600 bg-blue-50' : 'text-gray-400'}`}
                                        >
                                            <Terminal size={18} />
                                        </button>
                                    </div>
                                </div>

                                {/* Visual Progress Bar */}
                                <div className="relative pt-4">
                                    <div className="flex justify-between text-[10px] uppercase font-bold text-gray-400 mb-2 tracking-wider">
                                        <span className={step >= 1 ? 'text-blue-600' : ''}>Queued</span>
                                        <span className={step >= 2 ? 'text-blue-600' : ''}>Download</span>
                                        <span className={step >= 3 ? 'text-blue-600' : ''}>Analyze</span>
                                        <span className={step >= 4 ? 'text-blue-600' : ''}>Edit</span>
                                        <span className={step >= 5 ? 'text-blue-600' : ''}>Upload</span>
                                        <span className={step >= 7 ? 'text-green-600' : ''}>Done</span>
                                    </div>
                                    <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden flex relative">
                                        <div
                                            className={`h-full transition-all duration-700 ease-out ${step === -1 ? 'bg-red-500 w-full' : 'bg-blue-600'}`}
                                            style={{ width: step === -1 ? '100%' : `${(step / 7) * 100}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Terminal View */}
                                {isExpanded && (
                                    <div className="mt-4 bg-[#1e1e1e] rounded-md p-4 font-mono text-xs text-gray-300 h-64 overflow-y-auto shadow-inner border border-gray-800">
                                        <div className="flex justify-between items-center mb-2 border-b border-gray-700 pb-2">
                                            <span className="text-gray-500">Live Logs</span>
                                            <button onClick={() => setExpandedVideoId(null)} className="hover:text-white"><X size={14} /></button>
                                        </div>
                                        {logs.length === 0 ? (
                                            <div className="text-gray-600 italic">Waiting for logs...</div>
                                        ) : (
                                            logs.map((log) => (
                                                <div key={log.id} className="mb-1">
                                                    <span className="text-gray-600 mr-2">[{new Date(log.created_at).toLocaleTimeString()}]</span>
                                                    <span className={
                                                        log.level === 'error' ? 'text-red-400' :
                                                            log.level === 'success' ? 'text-green-400' : 'text-blue-300'
                                                    }>
                                                        {log.message}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                        <div ref={(el) => { el?.scrollIntoView({ behavior: 'smooth' }) }} />
                                    </div>
                                )}
                            </Card>
                        )
                    })
                )}
            </div>
        </div>
    )
}
