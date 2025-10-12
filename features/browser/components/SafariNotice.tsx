"use client"

const SafariNotice: React.FC = () => {
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

    return (
        <>
            {isSafari && (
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
            )}
        </>
    )
}

const VideoFormatSupport: React.FC = () => {
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

    return (
        <>
            <div className="text-sm text-gray-500">
                {isSafari ? 'MP4 format' : 'MP4, MOV formats'} • Up to 10 seconds
            </div>
        </>
    )
}

const AudioFormatSupport: React.FC = () => {
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

    return (
        <>
            <div className="text-sm text-gray-500">
                {isSafari ? 'MP3 format' : 'MP3, WAV, OGG, M4A'} • Trim to 10 seconds
            </div>
        </>
    )
}

const DropFormatSupport: React.FC = () => {
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

    return (
        <>
            <p className="text-white/70">
                {isSafari ? 'Drop in MP4 videos or MP3 audio files' : 'Drop in video or audio files'}
            </p>
        </>
    )
}

export {
    SafariNotice,
    VideoFormatSupport,
    AudioFormatSupport,
    DropFormatSupport
}