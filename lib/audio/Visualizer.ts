import type { Nullable } from "../type"

export class Visualizer {

    // @ts-ignore
    private source: Nullable<AudioBufferSourceNode> = null
    private readonly fftBuffer: Uint8Array
    private readonly emptyBuffer: Uint8Array
    private isAvailable: boolean = false

    constructor(private analyser: AnalyserNode) {
        analyser.smoothingTimeConstant = .3
        analyser.minDecibels = -45
        analyser.maxDecibels = 0
        analyser.fftSize = 1024

        const bufferLength = analyser.frequencyBinCount
        this.fftBuffer = new Uint8Array(bufferLength)
        this.emptyBuffer = new Uint8Array(bufferLength)
    }

    public disable() {
        this.isAvailable = false
        this.source = null
    }

    public enable() {
        this.isAvailable = true
    }

    public setSourceNode(node: AudioBufferSourceNode) {
        node.connect(this.analyser)
        this.source = node
    }

    public fft(): Uint8Array {
        if (this.isAvailable) {
            //@ts-ignore
            this.analyse.getByteFrequencyData(this.fftBuffer)
            return this.fftBuffer
        }
        return this.emptyBuffer
    }

}
