import { GetAndSetTransition } from "./Transition";
import type { Color4 } from "../render/Color";
import type { Transformable } from "../drawable/Transformable";
import { Time } from "../render/Time";
import { linear } from "./ease";
import type { TimeFunction } from "./ease";
import type { vec2 } from "../render/graphic/matrix/types";


// ──────────────────────────────────────────────────────────── 通道下标
// 顺序即构造顺序；只增不改，避免已记录的序号失效。
const CH_X = 0
const CH_Y = 1
const CH_SCALE_X = 2
const CH_SCALE_Y = 3
const CH_ALPHA = 4
const CH_ROTATE = 5
const CH_COLOR_R = 6
const CH_COLOR_G = 7
const CH_COLOR_B = 8
const CH_COLOR_A = 9
const CH_WIDTH = 10
const CH_HEIGHT = 11
const CHANNEL_COUNT = 12

// ──────────────────────────────────────────────────────────── 通道组
// 一次声明同时驱动哪些通道。模块级常量：声明时不分配任何对象。
const G_OFFSET = [CH_X, CH_Y] as const
const G_OFFSET_X = [CH_X] as const
const G_OFFSET_Y = [CH_Y] as const
const G_SCALE = [CH_SCALE_X, CH_SCALE_Y] as const
const G_SCALE_X = [CH_SCALE_X] as const
const G_SCALE_Y = [CH_SCALE_Y] as const
const G_ALPHA = [CH_ALPHA] as const
const G_ROTATE = [CH_ROTATE] as const
const G_COLOR = [CH_COLOR_R, CH_COLOR_G, CH_COLOR_B, CH_COLOR_A] as const
const G_WIDTH = [CH_WIDTH] as const
const G_HEIGHT = [CH_HEIGHT] as const
const G_SIZE = [CH_WIDTH, CH_HEIGHT] as const

/**
 * 变换过渡类，每一种变换相互独立，
 */
export class TransformTransition {

    /** 下标访问用，顺序与 CH_* 一致 */
    private readonly channels: readonly GetAndSetTransition[]

    /** 当前序列号。`restart()` 递增。 */
    private sequence = 0
    /** 每个通道上次被声明时的序列号；-1 = 从未声明 */
    private readonly channelSequence = new Int32Array(CHANNEL_COUNT).fill(-1)
    /** 只作用于下一条声明的延迟（一次性） */
    private pendingDelay = 0
    /** 复用缓冲，声明时不分配数组 */
    private readonly targets = new Float64Array(4)


    protected transitionX: GetAndSetTransition
    protected transitionY: GetAndSetTransition
    protected transitionScaleX: GetAndSetTransition
    protected transitionScaleY: GetAndSetTransition
    transitionAlpha: GetAndSetTransition
    protected transitionRotate: GetAndSetTransition

    protected transitionColorR: GetAndSetTransition
    protected transitionColorG: GetAndSetTransition
    protected transitionColorB: GetAndSetTransition
    protected transitionColorA: GetAndSetTransition

    protected transitionWidth: GetAndSetTransition
    protected transitionHeight: GetAndSetTransition

    constructor(public transform: Transformable) {
        this.transitionX = new GetAndSetTransition(
            () => transform.translateX, x => transform.translateX = x
        )
        this.transitionY = new GetAndSetTransition(
            () => transform.translateY, y => transform.translateY = y
        )
        this.transitionScaleX = new GetAndSetTransition(
            () => transform.scaleX, x => transform.scaleX = x
        )
        this.transitionScaleY = new GetAndSetTransition(
            () => transform.scaleY, y => transform.scaleY = y
        )
        this.transitionAlpha = new GetAndSetTransition(
            () => transform.alpha, a => transform.alpha = a
        )
        this.transitionRotate = new GetAndSetTransition(
            () => transform.rotate, r => transform.rotate = r
        )

        this.transitionColorR = new GetAndSetTransition(
            () => transform.colorR, r => transform.colorR = r
        )
        this.transitionColorG = new GetAndSetTransition(
            () => transform.colorG, g => transform.colorG = g
        )
        this.transitionColorB = new GetAndSetTransition(
            () => transform.colorB, b => transform.colorB = b
        )
        this.transitionColorA = new GetAndSetTransition(
            () => transform.colorA, a => transform.colorA = a
        )
        this.transitionWidth = new GetAndSetTransition(
            () => transform.width, w => transform.width = w
        )
        this.transitionHeight = new GetAndSetTransition(
            () => transform.height, h => transform.height = h
        )

        this.channels = [
            this.transitionX, this.transitionY,
            this.transitionScaleX, this.transitionScaleY,
            this.transitionAlpha, this.transitionRotate,
            this.transitionColorR, this.transitionColorG, this.transitionColorB, this.transitionColorA,
            this.transitionWidth, this.transitionHeight,
        ]
    }

    /**
     * 开始一段新序列：随后被声明的变换会**重新锚定到当前时刻**。
     * 与旧 `clear` 的区别只在命名与作用域：它不取消任何正在播放的段，
     * 旧段的丢弃仍然由 `TransitionGroup.update` 的接管逻辑完成。
     */
    public restart() {
        this.sequence++
        return this
    }

    /**
     * 把一组目标值写进一组通道。
     *
     * @param group    通道下标组（模块级常量）
     * @param count    组内通道数（= 需要写入的目标值个数）
     * @param duration 时长
     * @param ease     缓动
     *
     * 判定"是否需要重新锚定"：**组内任一通道的序列号与当前序列不一致就整组重锚**
     * （与旧实现 `transformType` 变化时整组 `setStartTime` 的行为一致，
     *  避免出现"一半通道锚定、一半通道用过期 timeOffset"的混合状态）。
     */
    private applyGroup(
        group: readonly number[],
        count: number,
        duration: number,
        ease: TimeFunction,
    ): void {
        const delay = this.pendingDelay
        this.pendingDelay = 0

        const seq = this.sequence
        let needAnchor = false
        for (let i = 0; i < count; i++) {
            if (this.channelSequence[group[i]] !== seq) {
                needAnchor = true
                break
            }
        }

        const channels = this.channels
        const targets = this.targets

        if (needAnchor) {
            const startTime = Time.currentTime + delay
            for (let i = 0; i < count; i++) {
                const index = group[i]
                channels[index].setStartTime(startTime)
                this.channelSequence[index] = seq
            }
            for (let i = 0; i < count; i++) {
                channels[group[i]].transitionTo(targets[i], duration, ease)
            }
        } else {
            // 同序列追加：时间轴接在上一段之后，delay 只插在本段之前
            for (let i = 0; i < count; i++) {
                channels[group[i]].transitionTo(targets[i], duration, ease, delay)
            }
        }
    }

    /**
     * 仅当变换类型变化时生效
     * @param ms
     */
    public delay(ms: number) {
        this.pendingDelay = ms
        return this
    }

    /**
     * 如果想正常开始一段新动画，你必须首先调用 clear
     */
    public get clear() {
        return this.restart()
    }

    /** 是否有任何通道还在播放（供 `View.update` 早退）。 */
    public get isPlaying(): boolean {
        const channels = this.channels
        for (let i = 0; i < channels.length; i++) {
            if (channels[i].isPlaying) return true
        }
        return false
    }

    public moveXTo(x: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = x;
        this.applyGroup(G_OFFSET_X, 1, duration, ease)
        return this
    }

    public moveYTo(y: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = y;
        this.applyGroup(G_OFFSET_Y, 1, duration, ease)
        return this
    }

    public moveTo(v: vec2, duration: number, ease: TimeFunction = linear) {
        return this.moveXyTo(v[0], v[1], duration, ease)
    }

    public moveXyTo(x: number, y: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = x;
        this.targets[1] = y;
        this.applyGroup(G_OFFSET, 2, duration, ease)
        return this
    }

    public scaleXTo(x: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = x;
        this.applyGroup(G_SCALE_X, 1, duration, ease)
        return this
    }

    public scaleYTo(y: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = y;
        this.applyGroup(G_SCALE_Y, 1, duration, ease)
        return this
    }

    public scaleTo(scale: vec2, duration: number, ease: TimeFunction = linear) {
        return this.scaleXyTo(scale[0], scale[1], duration, ease)
    }

    public scaleXyTo(x: number, y: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = x;
        this.targets[1] = y;
        this.applyGroup(G_SCALE, 2, duration, ease)
    }

    public fadeTo(alpha: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = alpha
        this.applyGroup(G_ALPHA, 1, duration, ease)
        return this
    }

    public rotateTo(degree: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = degree
        this.applyGroup(G_ROTATE, 1, duration, ease)
        return this
    }



    public colorTo(color: Color4, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = color[0]
        this.targets[1] = color[1]
        this.targets[2] = color[2]
        this.targets[3] = color[3]
        this.applyGroup(G_COLOR, 4, duration, ease)
        return this
    }

    public widthTo(w: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = w
        this.applyGroup(G_WIDTH, 1, duration, ease)
        return this
    }

    public heightTo(h: number, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = h;
        this.applyGroup(G_HEIGHT, 1, duration, ease)
        return this
    }

    public sizeTo(size: vec2, duration: number, ease: TimeFunction = linear) {
        this.targets[0] = size[0]
        this.targets[1] = size[1]
        this.applyGroup(G_SIZE, 2, duration, ease)
        return this
    }

    public updateTransform() {
        const time = Time.currentTime
        const channels = this.channels;
        for (let i = 0; i < channels.length; i++) {
            channels[i].update(time)
        }
    }

}
