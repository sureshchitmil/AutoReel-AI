import Sidebar from '@/components/Sidebar'
import { ChannelProvider } from '@/components/ChannelLayout'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <ChannelProvider>
            <div className="flex h-screen bg-gray-50">
                <Sidebar />
                <main className="flex-1 overflow-y-auto">
                    {children}
                </main>
            </div>
        </ChannelProvider>
    )
}
