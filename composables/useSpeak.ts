export function useSpeak() {
  const ttsAvailable = ref(true)
  let audio: HTMLAudioElement | null = null

  function playUrl(url: string) {
    if (!audio) audio = new Audio()
    audio.src = url
    audio.play().catch(() => {})
  }

  function speakLocal(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-US'
    u.rate = 0.85
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  }

  async function speak(text: string) {
    if (!text || import.meta.server) return
    if (ttsAvailable.value) {
      try {
        const res = await fetch(`/api/tts?text=${encodeURIComponent(text)}`)
        const type = res.headers.get('content-type') || ''
        if (res.ok && type.includes('audio')) {
          const blob = await res.blob()
          playUrl(URL.createObjectURL(blob))
          return
        }
        ttsAvailable.value = false
      } catch {
        ttsAvailable.value = false
      }
    }
    speakLocal(text)
  }

  return { speak, speakLocal, ttsAvailable }
}
