import { clamp } from "../render/math/common"
import { SingleEvent } from "../util/event"
import { PlayerState } from "./PlayState"
import { TimePlayer } from "./TimePlayer"
import { Visualizer } from "./Visualizer"

class BasicAudio {

    public readonly audioContext: AudioContext = new AudioContext()
    public audioBuffer: AudioBuffer | null = null
    private source: AudioBufferSourceNode | null = null
    private playbackRate: number = 1
    private readonly gainNode: GainNode = this.audioContext.createGain()

    constructor() {
        this.gainNode.connect(this.audioContext.destination)
    }

    public setVolume(value: number) {
        this.gainNode.gain.value = value
    }

    public onEnd: SingleEvent<void> = new SingleEvent<void>()

    public get audioSource(): AudioBufferSourceNode | null {
        return this.source
    }

    public get duration() {
        return this.audioBuffer?.duration ?? 0
    }

    public async decode(buffer: ArrayBuffer) {
        this.audioBuffer = await this.audioContext.decodeAudioData(buffer)
    }

    public pause() {
        const source = this.source
        if (!source) return
        source.onended = null
        source.stop()
        source.disconnect()
        this.source = null
    }

    public start(timeOffset: number) {
        const source = this.audioContext.createBufferSource()
        source.buffer = this.audioBuffer
        source.playbackRate.value = this.playbackRate
        source.connect(this.gainNode)
        source.onended = () => {
            this.pause()
            this.onEnd.invoke()
        }
        source.start(0, timeOffset)
        this.source = source;
    }

    public setPlaybackRate(value: number): boolean {
        this.playbackRate = value
        if (!this.source) return false
        this.source.playbackRate.value = value
        return true
    }

}

class InternalAudioDownloader {
    private abortController: AbortController | null = null

    public cancel() {
        this.abortController?.abort()
        this.abortController = null;
    }

    public async download(url: string): Promise<ArrayBuffer | null> {
        this.cancel()
        this.abortController = new AbortController()
        try {
            const response = await fetch(url, {
                signal: this.abortController.signal
            })
            const result = await response.arrayBuffer();
            this.abortController = null
            return result
        } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') {
                // ignore
            } else {
                console.error(err)
            }

        }

        return null
    }

}

export type MediaDataSource = string | Blob | ArrayBuffer

/**
 * todo: impl volume
 */
class AudioPlayer {

    private audio: BasicAudio = new BasicAudio()
    private isAvailable = false
    private time: TimePlayer = new TimePlayer()
    private visualizer: Visualizer | null = null
    private audioDownloader = new InternalAudioDownloader()

    private _duration = 0
    public volume = 1
    public onSeeked = new SingleEvent<boolean>()
    public onLoaded = new SingleEvent<void>()
    public playState = -1

    private loadId: number = 0;

    public get onEnd(){
        return this.audio.onEnd
    }

    private _busyState = [PlayerState.STATE_DECODING]
    public async setSource(src: MediaDataSource): Promise<void> {
        const currentLoadId = this.nextLoadId();

        this.pause()
        this.audio.pause()
        this.isAvailable = false
        this.seekTime = -1

        if (!(src instanceof ArrayBuffer)) {
            return;
        }
        this.playState = PlayerState.STATE_DECODING;
        await this.decode(src);
        if (currentLoadId !== this.loadId) {
            return;
        }
        this.isAvailable = true
        this.time.reset()
        this._duration = ~~(this.audio.duration * 1000)
        this.onLoaded.invoke()
    }

    public async setSourceUrl(path: string): Promise<void> {

        const currentLoadId = this.nextLoadId();
        this.audioDownloader.cancel()

        this.pause()
        this.audio.pause()
        this.isAvailable = false
        this.seekTime = -1
        this.playState = PlayerState.STATE_DECODING

        try {
            const buffer = await this.audioDownloader.download(path)
            if (!buffer || currentLoadId !== this.loadId) {
                return
            }

            await this.audio.decode(buffer)
            if (currentLoadId !== this.loadId) {
                console.warn("解码结果已过时，丢弃");
                return;
            }

            this.isAvailable = true;
            this.time.reset();
            this._duration = ~~(this.audio.duration * 1000);
            this.playState = PlayerState.STATE_DECODE_DONE;
            this.onLoaded.invoke();

            if (this.needToPlay) {
                this.needToPlay = false;
                this.play();
            }

        } catch (e) {
            console.error(e)
        }
    }

    private isBusy() {
        return this._busyState.includes(this.playState)
    }

    private isError() {
        return false
    }

    private nextLoadId() {
        return this.loadId = (this.loadId + 1) % (Number.MAX_SAFE_INTEGER - 10)
    }

    private async decode(arrayBuffer: ArrayBuffer) {
        this.playState = PlayerState.STATE_DECODING
        await this.audio.decode(arrayBuffer)
        this.playState = PlayerState.STATE_DECODE_DONE
    }

    //@ts-ignore
    private needToPlay = false

    public play() {
        if (this.isPlaying() || this.isError()) {
            return;
        }
        if (this.isBusy()) {
            this.needToPlay = true
            return
        }

        this.playState = PlayerState.STATE_PLAYING

        let startTime = 0
        if (this.seekTime > 0) {
            startTime = this.seekTime / 1000
            this.seekTime = -1
        } else {
            startTime = this.time.currentTime() / 1000
        }

        this.audio.start(startTime)

        this.time.play()
        const source = this.audio.audioSource
        if (source) {
            this.visualizer?.enable()
            this.visualizer?.setSourceNode(source)
        }

    }

    public pause() {
        if (this.playState === PlayerState.STATE_PAUSING  || this.isError()) {
            return;
        }
        if (this.isBusy()) {
            this.needToPlay = false
            return
        }
        this.playState = PlayerState.STATE_PAUSING

        this.audio.pause()
        this.time.pause()

        this.visualizer?.disable()
    }

    public toggle() {
        if (this.isPlaying()) {
            this.pause()
        } else {
            this.play()
        }
    }

    private seekTime = -1

    public seek(time: number) {
        if (this.isError()) {
            return
        }
        if (this.isBusy()) {
            this.seekTime = time
            return
        }
        let shouldReplay = this.isPlaying()
        if (shouldReplay) {
            this.pause()
        }
        this.time.seek(time)
        if (shouldReplay) {
            this.play()
        }
        this.onSeeked.invoke(true)
    }

    public speed(rate: number) {
        if (!this.isAvailable || this.isError()) {
            return
        }
        this.audio.setPlaybackRate(rate) && this.time.speed(rate)
    }

    public setVolume(v: number) {
        this.volume = clamp(v, 0, 1)
        this.audio.setVolume(this.volume)
    }

    public currentTime(): number {
        return Math.min(this.time.currentTime(), this.duration())
    }

    public duration(): number {
        return this._duration
    }

    public isPlaying(): boolean {
        return this.playState === PlayerState.STATE_PLAYING;
    }

    public stop() {
        this.seek(0)
        this.pause()
    }

    public getAudioBuffer(): AudioBuffer | null {
        // return this.audioBuffer
        return this.audio.audioBuffer
    }

    public getVisualizer(): Visualizer {
        if (this.visualizer != null) {
            return this.visualizer
        }
        const source = this.audio.audioSource
        const visualizer = new Visualizer(this.audio.audioContext.createAnalyser())
        if (this.isAvailable && source != null) {
            visualizer.setSourceNode(source)
        }
        this.visualizer = visualizer
        return visualizer
    }

    public getAudio() {
        return this.audio
    }

}

export default new AudioPlayer()
