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

export class VideoView extends View {

    private texture: Nullable<Texture> = null
    public videoObjectFitMember = new LayoutMember(Invalidation.Draw | Invalidation.Size)

    private _video: Nullable<HTMLVideoElement> = null

    /** 视频分辨率（元数据可能晚于首次布局到达，变化时需要重算显示区域） */
    private lastVideoWidth = 0
    private lastVideoHeight = 0

    /** 是否由本视图把 video 临时离屏挂到 DOM 上；释放时需要摘掉 */
    private appendedToDom = false

    public set video(video: HTMLVideoElement) {
        if (this._video === video) {
            this.invalidate(Invalidation.Draw, InvalidationSource.Self)
            return
        }

        this.detachVideoFromDom()

        this._video = video
        this.lastVideoWidth = 0
        this.lastVideoHeight = 0
        this.videoObjectFitMember.invalidate()

        this.attachVideoToDomIfNeeded(video)

        this.invalidate(Invalidation.Draw, InvalidationSource.Self)
    }

    public get video(): Nullable<HTMLVideoElement> {
        return this._video
    }

    /**
     * 把一个未挂到 DOM 的 video 离屏挂上去，让浏览器对它做正常合成：
     * 合成管线会按真实帧率提交帧，`texImage2D(video)` 采样到的是“当前已合成帧”，
     * 而不是解码缓冲区里超前的那几帧——否则会偶发画到未来帧再跳回，表现成跳帧/抽搐。
     *
     * 只接管由本视图挂载的情况：宿主已经自己挂到 DOM 的（`isConnected`）不重复处理。
     */
    private attachVideoToDomIfNeeded(video: HTMLVideoElement) {
        if (video.isConnected) return
        const root = document.body ?? document.documentElement
        if (!root) return

        video.style.position = 'fixed'
        video.style.top = '-9999px'
        video.style.left = '-9999px'
        video.style.width = '1px'
        video.style.height = '1px'
        video.style.pointerEvents = 'none'
        video.setAttribute('aria-hidden', 'true')

        root.appendChild(video)
        this.appendedToDom = true
    }

    private detachVideoFromDom() {
        if (!this.appendedToDom || this._video === null) return
        this._video.remove()
        this.appendedToDom = false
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

    public onUpdate() {
        super.onUpdate()

        const video = this._video
        if (video === null) return

        // HAVE_CURRENT_DATA(2) 就足以取到当前帧；流式 mp4 基本到不了 HAVE_ENOUGH_DATA(4)
        if (video.readyState >= video.HAVE_CURRENT_DATA && video.videoWidth > 0) {
            if (this.texture === null) {
                this.texture = TextureStore.create()
            }

            // 每帧都上传。视频源走的是 texImage2D 快路径，重复上传同一帧没有副作用；
            // 不用 currentTime 去重（它只是媒体时钟、不是帧序号，用来判断“有没有新帧”会丢帧）。
            // 避免“画到未来帧”靠的是上面把 video 离屏挂进 DOM，让它按真实帧率合成提交。
            this.texture.setTextureVideo(video)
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
        this.detachVideoFromDom()
        if (this.texture)
            TextureStore.scheduleDispose(this.texture)
        this.texture = null
    }

}
