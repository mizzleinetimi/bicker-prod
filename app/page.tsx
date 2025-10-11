// import { DeployButton } from "@/components/deploy-button";
// import { EnvVarWarning } from "@/components/env-var-warning";
// import { AuthButton } from "@/components/auth-button";
// import { Hero } from "@/components/hero";
// import { ThemeSwitcher } from "@/components/theme-switcher";
// import { ConnectSupabaseSteps } from "@/components/tutorial/connect-supabase-steps";
// import { SignUpUserSteps } from "@/components/tutorial/sign-up-user-steps";
// import { hasEnvVars } from "@/lib/utils";
import Link from "next/link";
import BoltBadge from "@/components/BoltBadge";
import Logo from "@/components/Logo";
import { ArrowRight, MessageCircle, Music, Share2, TrendingUp, Upload, Video, Volume2, Zap } from "lucide-react";

export default function Home() {
  return (
    // <main className="min-h-screen flex flex-col items-center">
    //   <div className="flex-1 w-full flex flex-col gap-20 items-center">
    //     <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
    //       <div className="w-full max-w-5xl flex justify-between items-center p-3 px-5 text-sm">
    //         <div className="flex gap-5 items-center font-semibold">
    //           <Link href={"/"}>Next.js Supabase Starter</Link>
    //           <div className="flex items-center gap-2">
    //             <DeployButton />
    //           </div>
    //         </div>
    //         {!hasEnvVars ? <EnvVarWarning /> : <AuthButton />}
    //       </div>
    //     </nav>
    //     <div className="flex-1 flex flex-col gap-20 max-w-5xl p-5">
    //       <Hero />
    //       <main className="flex-1 flex flex-col gap-6 px-4">
    //         <h2 className="font-medium text-xl mb-4">Next steps</h2>
    //         {hasEnvVars ? <SignUpUserSteps /> : <ConnectSupabaseSteps />}
    //       </main>
    //     </div>

    //     <footer className="w-full flex items-center justify-center border-t mx-auto text-center text-xs gap-8 py-16">
    //       <p>
    //         Powered by{" "}
    //         <a
    //           href="https://supabase.com/?utm_source=create-next-app&utm_medium=template&utm_term=nextjs"
    //           target="_blank"
    //           className="font-bold hover:underline"
    //           rel="noreferrer"
    //         >
    //           Supabase
    //         </a>
    //       </p>
    //       <ThemeSwitcher />
    //     </footer>
    //   </div>
    // </main>

    <>
      <div className="min-h-screen bg-bickqr-dark text-white">
        {/* Bolt.new Badge */}
        <BoltBadge />

        {/* Subtle background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
          <div className="absolute top-20 left-10 w-1 h-1 bg-bickqr-yellow rounded-full animate-pulse"></div>
          <div className="absolute top-40 right-20 w-1 h-1 bg-bickqr-red rounded-full animate-pulse delay-1000"></div>
          <div className="absolute bottom-32 left-1/4 w-1 h-1 bg-bickqr-yellow rounded-full animate-pulse delay-500"></div>
          <div className="absolute bottom-20 right-10 w-1 h-1 bg-bickqr-red rounded-full animate-pulse delay-700"></div>
        </div>

        <div className="relative z-10 container mx-auto px-6 py-16">
          {/* Header */}
          <div className="text-center mb-16">
            <div className="mb-8">
              <Logo size="lg" />
            </div>

            <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
              Heard something <span className="text-bickqr-red">hilarious</span> in a video?<br />
              <span className="text-bickqr-yellow">Share it instantly.</span>
            </h1>

            <p className="text-xl text-white/80 max-w-2xl mx-auto mb-12 leading-relaxed">
              Turn any video moment into a shareable audio clip, or upload audio files directly.
              Perfect for group chats, Discord reactions, and those "you have to hear this" moments.
            </p>

            {/* Safari Notice */}
            {/* {isSafari && (
              <div className="max-w-md mx-auto mb-8 p-4 bg-blue-900/50 border border-blue-500 rounded-xl text-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">🍎</span>
                  <span className="font-semibold">Safari User</span>
                </div>
                <p className="text-sm">
                  For the best experience, please use <strong>MP4 videos</strong> and <strong>MP3 audio files</strong>.
                  Consider using Chrome or Firefox for full feature support.
                </p>
              </div>
            )} */}

            {/* Main CTA */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-16">
              <Link

                href="/upload"
                className="inline-flex items-center gap-3 bg-gradient-to-r from-bickqr-red to-bickqr-red-hover text-white font-bold px-8 py-4 rounded-2xl hover:shadow-xl hover:scale-105 transition-all duration-200 text-lg"
              >
                <Upload className="w-6 h-6" />
                Start Creating
              </Link>

              <Link
                href="/explore"
                className="inline-flex items-center gap-2 bg-bickqr-yellow hover:bg-yellow-500 text-black font-semibold px-6 py-3 rounded-xl transition-all duration-200"
              >
                Browse Existing Bicks
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>

          {/* Upload Options Preview */}
          <div className="max-w-4xl mx-auto mb-16">
            <h2 className="text-2xl font-bold text-center mb-8">Two ways to create amazing audio clips</h2>

            <div className="grid md:grid-cols-2 gap-8">
              {/* Video Upload */}
              <Link href="/upload" className="group">
                <div className="bg-gray-900 rounded-2xl p-8 border border-gray-800 hover:border-gray-700 transition-all duration-300 group-hover:scale-105">
                  <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-bickqr-red/20 to-bickqr-red/10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Video className="w-8 h-8 text-bickqr-red" />
                    </div>
                    <h3 className="text-xl font-bold mb-3 text-white">From Video</h3>
                    <p className="text-gray-400 mb-4">
                      Extract perfect audio moments from video files with our advanced timeline editor.
                    </p>
                    {/* <div className="text-sm text-gray-500">
                      {isSafari ? 'MP4 format' : 'MP4, MOV formats'} • Up to 10 seconds
                    </div> */}
                  </div>
                </div>
              </Link>

              {/* Audio Upload */}
              <Link href="/upload" className="group">
                <div className="bg-gray-900 rounded-2xl p-8 border border-gray-800 hover:border-gray-700 transition-all duration-300 group-hover:scale-105">
                  <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-bickqr-yellow/20 to-bickqr-yellow/10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                      <Music className="w-8 h-8 text-bickqr-yellow" />
                    </div>
                    <h3 className="text-xl font-bold mb-3 text-white">Direct Audio</h3>
                    <p className="text-gray-400 mb-4">
                      Upload audio files directly and trim them to the perfect length for sharing.
                    </p>
                    {/* <div className="text-sm text-gray-500">
                      {isSafari ? 'MP3 format' : 'MP3, WAV, OGG, M4A'} • Trim to 10 seconds
                    </div> */}
                  </div>
                </div>
              </Link>
            </div>
          </div>

          {/* How it Works */}
          <div className="max-w-4xl mx-auto mb-16">
            <h2 className="text-2xl font-bold text-center mb-12">Three steps to viral audio</h2>

            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="bg-gray-900 rounded-2xl p-6 mb-4">
                  <div className="bg-bickqr-red rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4">
                    <Upload className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Upload Content</h3>
                  {/* <p className="text-white/70">
                    {isSafari ? 'Drop in MP4 videos or MP3 audio files' : 'Drop in video or audio files'}
                  </p> */}
                </div>
              </div>

              <div className="text-center">
                <div className="bg-gray-900 rounded-2xl p-6 mb-4">
                  <div className="bg-bickqr-yellow rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4">
                    <Volume2 className="w-6 h-6 text-black" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Clip the Good Part</h3>
                  <p className="text-white/70">Select up to 10 seconds with precision controls</p>
                </div>
              </div>

              <div className="text-center">
                <div className="bg-gray-900 rounded-2xl p-6 mb-4">
                  <div className="bg-gradient-to-r from-bickqr-red to-bickqr-yellow rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-4">
                    <MessageCircle className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Share Everywhere</h3>
                  <p className="text-white/70">Works in any chat or platform</p>
                </div>
              </div>
            </div>
          </div>

          {/* Use Cases */}
          <div className="max-w-3xl mx-auto mb-16">
            <h2 className="text-2xl font-bold text-center mb-8">Perfect for</h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                <div className="flex items-center gap-3 mb-3">
                  <MessageCircle className="w-5 h-5 text-bickqr-yellow" />
                  <h3 className="font-semibold">Group Chat Reactions</h3>
                </div>
                <p className="text-white/70 text-sm">That perfect "bruh" moment or epic fail sound</p>
              </div>

              <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                <div className="flex items-center gap-3 mb-3">
                  <Share2 className="w-5 h-5 text-bickqr-red" />
                  <h3 className="font-semibold">Discord & Telegram</h3>
                </div>
                <p className="text-white/70 text-sm">Instant audio reactions that play inline</p>
              </div>

              <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                <div className="flex items-center gap-3 mb-3">
                  <Zap className="w-5 h-5 text-bickqr-yellow" />
                  <h3 className="font-semibold">Meme Creation</h3>
                </div>
                <p className="text-white/70 text-sm">Turn viral video moments into shareable audio</p>
              </div>

              <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
                <div className="flex items-center gap-3 mb-3">
                  <TrendingUp className="w-5 h-5 text-bickqr-red" />
                  <h3 className="font-semibold">Content Creation</h3>
                </div>
                <p className="text-white/70 text-sm">Quick audio clips for your own content</p>
              </div>
            </div>
          </div>

          {/* Browser Compatibility Notice */}
          <div className="max-w-2xl mx-auto mb-16 text-center">
            <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-3 text-bickqr-yellow">Browser Compatibility</h3>
              <div className="grid md:grid-cols-3 gap-4 text-sm">
                <div className="flex items-center justify-center gap-2">
                  <span className="text-green-400">✓</span>
                  <span>Chrome (Best)</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-green-400">✓</span>
                  <span>Firefox (Great)</span>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-yellow-400">⚠</span>
                  <span>Safari (Limited)</span>
                </div>
              </div>
              <p className="text-white/60 text-xs mt-3">
                Safari users: Use MP4/MP3 files for best results. Some features may be limited.
              </p>
            </div>
          </div>

          {/* Browse Section */}
          <div className="text-center mb-16">
            <h2 className="text-2xl font-bold mb-4">Discover trending audio clips</h2>
            <p className="text-white/70 mb-8">See what others are sharing and find your next favorite sound</p>

            <Link
              href="/explore"
              className="inline-flex items-center gap-2 bg-bickqr-yellow text-black font-semibold px-6 py-3 rounded-xl hover:bg-yellow-500 transition-colors"
            >
              <TrendingUp className="w-5 h-5" />
              Browse Bicks
            </Link>
          </div>

          {/* Footer */}
          <footer className="text-center text-white/50 text-sm border-t border-gray-800 pt-8">
            <p>© 2025 Bickqr. Made for sharing those perfect moments.</p>
          </footer>
        </div>
      </div>
    </>
  );
}
