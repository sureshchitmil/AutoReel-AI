import Link from "next/link";
import { ArrowRight, Video, Youtube, Instagram, UploadCloud } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="px-6 py-4 flex items-center justify-between border-b border-slate-100">
        <div className="flex items-center gap-2 font-bold text-xl">
          <Video className="w-6 h-6 text-blue-600" />
          <span>AutoReel AI</span>
        </div>
        <div className="flex gap-4">
          <Link href="/login" className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900">
            Sign In
          </Link>
          <Link href="/login" className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800">
            Get Started
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col">
        <section className="py-20 px-6 text-center max-w-4xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-sm font-medium">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
            </span>
            Automated Video Distribution
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-slate-900 leading-tight">
            From Google Drive to <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-600 to-purple-600">Viral Short.</span>
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            AutoReel AI automatically picks up videos from your Drive, generates viral metadata using Gemini AI, watermarks them, and posts to YouTube Shorts & Instagram Reels.
          </p>
          <div className="pt-4 flex justify-center gap-4">
            <Link href="/login" className="inline-flex items-center gap-2 px-8 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-all shadow-lg shadow-blue-200">
              Start Automating <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* Features */}
        <section className="py-20 bg-slate-50 px-6">
          <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={<UploadCloud className="w-8 h-8 text-blue-600" />}
              title="Drive Integation"
              description="Simply drop files into a folder. We handle the rest."
            />
            <FeatureCard
              icon={<Youtube className="w-8 h-8 text-red-600" />}
              title="YouTube Shorts"
              description="Optimized uploads with AI-generated titles and tags."
            />
            <FeatureCard
              icon={<Instagram className="w-8 h-8 text-pink-600" />}
              title="Instagram Reels"
              description="Cross-post effortlessly to grow your audience everywhere."
            />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 text-center text-slate-500 text-sm border-t border-slate-100">
        © {new Date().getFullYear()} AutoReel AI. Built for automated growth.
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col items-start gap-4 hover:shadow-md transition-shadow">
      <div className="p-3 bg-slate-50 rounded-lg">{icon}</div>
      <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
      <p className="text-slate-600">{description}</p>
    </div>
  )
}
