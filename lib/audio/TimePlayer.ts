import { currentMilliseconds } from "../util/misc"



export class TimePlayer {

    private previousTime = 0
    private startTime = 0
    private isPlaying = false
    private _current = 0
    private sp = 1

    public reset() {
        this.sp = 1
        this._current = 0
        this.previousTime = 0
        this.startTime = 0
        this.isPlaying = false
    }

    public play() {
        this.isPlaying = true
        this.startTime = currentMilliseconds()
    }

    public pause() {
        this.isPlaying = false
        this.previousTime = this._current
    }

    public seek(milliseconds: number) {
        this.startTime = currentMilliseconds()
        this._current = milliseconds
        this.previousTime = milliseconds
    }

    public currentTime() {
        if (this.isPlaying) {
            this._current = this.previousTime + Math.floor((currentMilliseconds() - this.startTime) * this.sp)
        }
        return this._current
    }

    public speed(s: number) {
        this.sp = s
        this.previousTime = this._current
        this.startTime = currentMilliseconds()
    }
}
