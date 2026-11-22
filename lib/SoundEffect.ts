import type { Nullable } from "./type"

let audioContext: Nullable<AudioContext> = null

/** 惰性创建：避免模块被 import 时就占用音频设备 / 触发自动播放策略告警 */
function getAudioContext(): AudioContext {
    return (audioContext ??= new AudioContext())
}

export function playSound(buffer: AudioBuffer) {
    const context = getAudioContext()
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.start()
    source.onended = () => {
        source.stop()
        source.disconnect()
    }
}
