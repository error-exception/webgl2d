import { Invalidation, InvalidationSource } from "../drawable/Invalidation";
import { LayoutMember } from "../layout/LayoutValue";
import type { Canvas } from "../render/canvas/Canvas";
import { color } from "../render/Color";
import type { Texture } from "../render/graphic/core/Texture";
import { TextureStore } from "../render/graphic/texture/TextureStore";
import type { Nullable } from "../type";
import { View } from "./View";

export type VideoObjectFit = "contains" | "cover" | "fill"

interface VideoRectangle {
    x: number
    y: number
    width: number
    height: number
}

/** 部分 TS lib 里还没有 `requestVideoFrameCallback`，这里单独收窄一下类型 */
// type VideoWithFrameCallback = HTMLVideoElement & {
//     requestVideoFrameCallback?: (callback: () => void) => number
// }

export class VideoView extends View {

    private texture: Nullable<Texture> = null
    public videoObjectFitMember = new LayoutMember(Invalidation.Draw | Invalidation.Size)

    private _video: Nullable<HTMLVideoElement> = null

    /** 视频分辨率（元数据可能晚于首次布局到达，变化时需要重算显示区域） */
    private lastVideoWidth = 0
    private lastVideoHeight = 0
    private lastVideoTime = NaN

    // /** 是否收到过尚未上传的新视频帧 */
    // private videoFrameUpdated = true
    // /** 浏览器是否支持逐帧回调；不支持时退回“每次更新都上传” */
    // private usesFrameCallback = false

    public set video(video: HTMLVideoElement) {
        this._video = video
        this.lastVideoWidth = 0
        this.lastVideoHeight = 0
        this.lastVideoTime = NaN
        // this.videoFrameUpdated = true
        this.videoObjectFitMember.invalidate()
        // this.bindVideoFrameCallback(video)
        this.invalidate(Invalidation.Draw, InvalidationSource.Self)
    }

    public get video(): Nullable<HTMLVideoElement> {
        return this._video
    }

    private videoRectangle: VideoRectangle = {
        x: 0,
        y: 0,
        width: 0,
        height: 0
    }

    private _objectFit: VideoObjectFit = "contains"

    public set objectFit(objectFit: VideoObjectFit) {
        if (this._objectFit === objectFit) return
        this._objectFit = objectFit
        this.videoObjectFitMember.invalidate()
        this.invalidate(Invalidation.Draw, InvalidationSource.Self)
    }

    public get objectFit(): VideoObjectFit {
        return this._objectFit
    }

    // blend 由 Transformable → Appearance 提供（默认 Normal），不再单独声明字段

    constructor() {
        super()
        this.layoutList.push(this.videoObjectFitMember)
        this.color = color.White
    }

    // /**
    //  * 用逐帧回调标记“来了新帧”，避免同一视频帧被重复 `texImage2D`。
    //  * 视频 30fps、显示 60fps 时能省掉一半上传；不支持该 API 的浏览器直接退回逐帧上传。
    //  */
    // private bindVideoFrameCallback(video: HTMLVideoElement) {
    //     const target = video as VideoWithFrameCallback
    //     const request = target.requestVideoFrameCallback
    //     if (request === undefined) {
    //         this.usesFrameCallback = false
    //         return
    //     }

    //     this.usesFrameCallback = true
    //     const onFrame = () => {
    //         this.videoFrameUpdated = true
    //         request.call(target, onFrame)
    //     }
    //     request.call(target, onFrame)
    // }

    public onUpdate() {
        super.onUpdate()

        const video = this._video
        if (video === null) return

        // HAVE_CURRENT_DATA(2) 就足以取到当前帧；流式 mp4 基本到不了 HAVE_ENOUGH_DATA(4)
        if (video.readyState >= video.HAVE_CURRENT_DATA && video.videoWidth > 0) {
            if (this.texture === null) {
                this.texture = TextureStore.create()
            }
            const time = video.currentTime
            if (time !== this.lastVideoTime) {
                this.texture.setTextureVideo(video)
            }

            // if (this.videoFrameUpdated || !this.usesFrameCallback) {
            //     this.videoFrameUpdated = false
            // }
        }

        const width = video.videoWidth
        const height = video.videoHeight
        if (width !== this.lastVideoWidth || height !== this.lastVideoHeight) {
            this.lastVideoWidth = width
            this.lastVideoHeight = height
            this.videoObjectFitMember.invalidate()
        }

        if (!this.videoObjectFitMember.isValid()) {
            this.computeVideoRectangle()
            // 首帧时自身尺寸/纹理尺寸可能还没解析出来；直接 validate 会把 0x0 一直缓存下去，
            // 所以只有在“三项都就绪”之后才标记完成，否则下一帧重试。
            const ready = this.width > 0 && this.height > 0 &&
                this.texture !== null && this.texture.imageWidth > 0 && this.texture.imageHeight > 0
            if (ready) {
                this.videoObjectFitMember.validate()
            }
        }
    }

    private computeVideoRectangle() {
        const texture = this.texture
        const video = this._video
        if (texture === null || video === null) {
            this.setVideoRectangle(0, 0, 0, 0)
            return
        }

        const videoWidth = texture.imageWidth
        const videoHeight = texture.imageHeight
        // 首帧上传之前尺寸是 0，直接算会得到 Infinity/NaN，画面就再也不会出现
        if (videoWidth <= 0 || videoHeight <= 0) {
            this.setVideoRectangle(0, 0, 0, 0)
            return
        }

        const containerWidth = this.width
        const containerHeight = this.height

        switch (this._objectFit) {
            case "fill":
                this.setVideoRectangle(0, 0, containerWidth, containerHeight)
                break

            case "contains": {
                const scale = Math.min(containerWidth / videoWidth, containerHeight / videoHeight)
                const width = videoWidth * scale
                const height = videoHeight * scale
                this.setVideoRectangle(
                    (containerWidth - width) / 2,
                    (containerHeight - height) / 2,
                    width,
                    height
                )
                break
            }

            case "cover": {
                const scale = Math.max(containerWidth / videoWidth, containerHeight / videoHeight)
                const width = videoWidth * scale
                const height = videoHeight * scale
                this.setVideoRectangle(
                    (containerWidth - width) / 2,
                    (containerHeight - height) / 2,
                    width,
                    height
                )
                break
            }
        }
    }

    /** 原地写入，避免每次重算都分配对象 */
    private setVideoRectangle(x: number, y: number, width: number, height: number) {
        const rectangle = this.videoRectangle
        rectangle.x = x
        rectangle.y = y
        rectangle.width = width
        rectangle.height = height
    }

    public onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        const texture = this.texture
        if (texture === null) return

        const rectangle = this.videoRectangle
        if (rectangle.width <= 0 || rectangle.height <= 0) return

        canvas.drawTexture(
            texture,
            rectangle.x,
            rectangle.y,
            rectangle.width,
            rectangle.height
        )
    }

    protected onDispose(): void {
        super.onDispose()
        this.texture?.dispose()
        this.texture = null
    }

}
