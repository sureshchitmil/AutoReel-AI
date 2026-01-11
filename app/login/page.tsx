import AuthButton from '@/components/auth-button'

export default function LoginPage() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
            <div className="p-8 bg-white rounded-lg shadow-md max-w-sm w-full text-center">
                <h1 className="text-2xl font-bold mb-6 text-gray-900">AutoReel AI</h1>
                <p className="text-gray-600 mb-8">Sign in to connect your accounts</p>
                <AuthButton />
            </div>
        </div>
    )
}
