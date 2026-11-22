
import { Coordinate2 } from "../render/Coordinate2.js";
import type {Canvas} from "../render/canvas/Canvas.js";
import type {Drawable} from "../drawable/Drawable.js";
import { Invalidation, InvalidationSource } from "../drawable/Invalidation.js";
import { Transformable } from "../drawable/Transformable.js";
import type {MouseEvent} from "../event/ViewMouseEventSystem.js";
import { LayoutMember, LayoutValue } from "../layout/LayoutValue.js";
import { TransformTransition } from "../transition/TransformTransition.js";
import type { Nullable } from "../type.js";
import { almostEquals } from "../util/misc.js";
import type {ViewGroup} from "./ViewGroup.js";
import type { Disposable } from "../render/graphic/core/Disposable.js";
import type { vec2 } from "../render/graphic/matrix/types.js";
import { vector2 } from "../render/graphic/matrix/vec2.js";

/** 命中测试用的临时量 */
const hitScratch = vector2.create()

/**
 * 视图：布局 + 变换 + 失效 + 事件。
 *
 * # 三层职责
 * - **布局**（`sizeMode` / `anchor` / `position`）：真值在 `sizeMode`，解析结果写进
 *   `transform.setSize()` / `transform.setLayoutPosition()`。`ViewGroup` 是布局权威。
 * - **变换**（`offset` / `scale` / `rotation` / `pivot`）：全部转发到 `Transformable.transform`，
 *   由 `Transform2D` 持有唯一真值，矩阵按版本号懒算。
 * - **外观**（`alpha` / `color` / `blend`）：转发到 `appearance`，与矩阵版本互不干扰。
 *
 * # 与旧实现的差别
 * - 删除 `viewTranslate` / `_translate` / `_actualOrigin` / `actualOrigin`：这些是同一份
 *   "偏移/枢轴"的多个副本，且 `ViewDrawable` 每帧覆写它们，导致外部写入被冲掉、子节点变换慢一帧。
 * - 删除 `computedQuad`：命中测试改为 `worldToLocal()` + 本地矩形判定，不再依赖"绘制过"。
 * - 删除 `drawable` / `rectangle` / `padding*` / `content*`：前者是空壳抽象，后两者没有任何消费者。
 */
export class View extends Transformable implements Disposable, Drawable {

    /** 父节点。类型收窄成 ViewGroup，但不重复声明存储（`declare` 不产生字段）。 */
    public declare parent: Nullable<ViewGroup>

    public state: ViewState = ViewState.Ready

    /** 参与失效传播的布局成员。 */
    public layoutList: LayoutMember[] = []

    public isVisible = true

    public isMouseEventEnabled = false

    /**
     * 父容器内的对齐方式：(0,0)=左上，(0.5,0.5)=居中，(1,1)=右下。
     * **只负责"在父容器里怎么摆"，不负责自身旋转中心**（那是 `pivot`）。
     */
    private readonly _anchor: vec2 = vector2.create()

    /** 尺寸的**真值**（负数表示按父容器比例自适应）。 */
    private readonly sizeMode: vec2 = vector2.create()

    /** 尺寸解析缓存；解析结果会同步进 `transform.setSize()`。 */
    private readonly sizeBacking: LayoutValue<vec2>

    private _transition: Nullable<TransformTransition> = null

    constructor() {
        super()
        this.sizeBacking = new LayoutValue<vec2>(Invalidation.Size, () => this.resolveSize())
        this.layoutList.push(this.sizeBacking)
    }

    // ════════════════════════════════════════════ 生命周期

    public onLoad(): void {
        this.invalidate(Invalidation.All, InvalidationSource.Self)
    }

    public onWindowResize(): void {
        this.invalidate(Invalidation.All)
    }

    public update(): void {
        let state = this.state
        if (state === ViewState.Ready) {
            state = ViewState.Loaded
            this.state = state
            this.onLoad()
        }
        if (state >= ViewState.Loaded && state < ViewState.Disposed) {
            this.onUpdate()
            // 动画系统未改造：仍然由 TransformTransition 自己读写属性。
            // 懒加载保证"不做动画的 View 一个对象都不建"。
            if (this._transition !== null && this._transition.isPlaying) {
                this._transition.updateTransform()
            }
        }
    }

    public onUpdate(): void {}

    public dispose(): void {
        if (this.state >= ViewState.Disposed) return
        this.layoutList.length = 0
        this.parent?.removeChild(this)
        this.state = ViewState.Disposed
        this.onDispose()
    }

    protected onDispose(): void {}

    public remove(): void {
        this.parent?.removeView(this)
    }

    // ════════════════════════════════════════════ 布局

    public get anchor(): vec2 {
        return this._anchor
    }

    public set anchor(a: vec2) {
        this.setAnchor(a[0], a[1])
    }

    public setAnchor(x: number, y: number): void {
        if (almostEquals(this._anchor[0], x) && almostEquals(this._anchor[1], y)) return
        this._anchor[0] = x
        this._anchor[1] = y
        this.invalidate(Invalidation.Position)
    }

    /** 左上角在父空间的位置。 */
    public get position(): vec2 {
        return vector2.fromValues(this.transform.layoutX, this.transform.layoutY)
    }

    public set position(p: vec2) {
        this.setPosition(p[0], p[1])
    }

    public setPosition(x: number, y: number): void {
        this.transform.setLayoutPosition(x, y)
        this.invalidate(Invalidation.Position)
    }

    /**
     * 布局阶段由父容器调用：只写值、**不**回传失效。
     * 若这里也 `invalidate(Position)`，父容器每帧都会被自己标脏 → 每帧重复排版。
     */
    public applyLayoutPosition(x: number, y: number): void {
        this.transform.setLayoutPosition(x, y)
    }

    private resolveSize(): vec2 {
        const parentWidth = this.parent !== null ? this.parent.width : Coordinate2.size[0]
        const parentHeight = this.parent !== null ? this.parent.height : Coordinate2.size[1]
        const mode = this.sizeMode
        const width = mode[0] < 0 ? parentWidth * Math.abs(mode[0]) : mode[0]
        const height = mode[1] < 0 ? parentHeight * Math.abs(mode[1]) : mode[1]
        this.transform.setSize(width, height)
        return vector2.fromValues(width, height)
    }

    public get width(): number {
        return this.sizeBacking.value[0]
    }

    public set width(w: number) {
        // 比较 sizeMode 而不是已解析尺寸：否则 fill/percent 的视图永远"看起来没变"
        // 而拒绝显式赋值，且每次赋同样的值都会重复失效。
        if (this.sizeMode[0] === w) return
        this.sizeMode[0] = w
        this.invalidate(Invalidation.Size)
    }

    public get height(): number {
        return this.sizeBacking.value[1]
    }

    public set height(h: number) {
        if (this.sizeMode[1] === h) return
        this.sizeMode[1] = h
        this.invalidate(Invalidation.Size)
    }

    public get size(): vec2 {
        const value = this.sizeBacking.value
        return vector2.fromValues(value[0], value[1])
    }

    public set size(size: vec2) {
        if (this.sizeMode[0] === size[0] && this.sizeMode[1] === size[1]) return
        vector2.copy(this.sizeMode, size)
        this.invalidate(Invalidation.Size)
    }

    // ════════════════════════════════════════════ 失效

    public invalidate(invalidate: number = Invalidation.None, source: number = InvalidationSource.Self): void {
        if (source === InvalidationSource.Self) {
            this.parent?.invalidate(invalidate, InvalidationSource.Child)
        }
        // 来自子节点的失效不涉及自身重绘（绘制是整树进行的）
        if (source === InvalidationSource.Child) {
            invalidate &= ~(Invalidation.Draw)
        }

        const list = this.layoutList
        for (let i = 0; i < list.length; i++) {
            const layout = list[i]
            if ((invalidate & layout.invalidation) > 0) {
                layout.invalidate()
            }
        }

        this.onInvalidate(invalidate, source)
    }

    protected onInvalidate(_invalidate: number, _source: number): void {}

    // ════════════════════════════════════════════ 绘制

    /** 尺寸解析必须在矩阵计算之前完成（pivot 依赖尺寸）。 */
    protected onBeforeEnsureWorld(): void {
        void this.sizeBacking.value
    }

    public get isNotPresent(): boolean {
        return almostEquals(this.width, 0) || almostEquals(this.height, 0) ||
            almostEquals(this.transform.scaleX, 0) || almostEquals(this.transform.scaleY, 0) ||
            !this.isVisible || almostEquals(this.appearance.alpha, 0)
    }

    public get isDrawable(): boolean {
        const state = this.state
        return state >= ViewState.Loaded && state < ViewState.Disposed && !this.isNotPresent
    }

    /**
     * 绘制自身与子节点。
     *
     * 矩阵在这里按需计算一次（`ensureWorld()`）：父节点先于子节点绘制，所以每个节点的
     * 父矩阵都已经是新的，摊还成本 O(1)，不需要额外的"全树刷新"遍历。
     */
    public draw(canvas: Canvas): void {
        if (!this.isDrawable) return

        this.ensureWorld()

        const appearance = this.appearance
        canvas.save()
        canvas.setColor(appearance.colorRef)
        canvas.setGlobalAlpha(appearance.alpha)
        canvas.setMatrix3(this.worldMatrix)
        canvas.setBlend(appearance.blend)

        this.onDraw(canvas)
        this.drawChildren(canvas)

        canvas.restore()
    }

    /** 子类绘制自身内容；矩阵与状态已由 `draw()` 准备好。 */
    public onDraw(_canvas: Canvas): void {}

    /** 容器覆盖它来绘制子节点（`ViewGroup`）。 */
    protected drawChildren(_canvas: Canvas): void {}

    // ════════════════════════════════════════════ 命中测试

    /**
     * 世界坐标是否落在本视图内。
     *
     * 用 `worldToLocal()` 逆变换代替旧的 `computedQuad` 判定：
     * 旋转/缩放自动正确，也不依赖"这一帧是否被绘制过"。
     */
    public hitTest(worldX: number, worldY: number): boolean {
        if (!this.isVisible || this.state >= ViewState.Disposed) return false
        if (!this.worldToLocal(worldX, worldY, hitScratch)) return false
        return hitScratch[0] >= 0 && hitScratch[0] <= this.width &&
            hitScratch[1] >= 0 && hitScratch[1] <= this.height
    }

    // ════════════════════════════════════════════ 动画（TransformTransition 未改造）

    public get transition(): TransformTransition {
        let transition = this._transition
        if (transition === null) {
            transition = new TransformTransition(this)
            this._transition = transition
        }
        return transition
    }

    public clearTransform() {
        return this.transition.clear
    }

    // ════════════════════════════════════════════ 事件

    public onClick(_event: MouseEvent): void {}
    public onMouseDown(_event: MouseEvent): void {}
    public onMouseUp(_event: MouseEvent): void {}
    public onMouseMove(_event: MouseEvent): void {}
    public onHover(_event: MouseEvent): void {}
    public onHoverLost(_event: MouseEvent): void {}
    public onDrag(_event: MouseEvent): void {}
    public onDragLost(_event: MouseEvent): void {}
}

/**
 * @internal
 * 视图状态。状态只前进，不回退。
 */
export enum ViewState {
    /** 尚未加载 */
    Ready = 1,
    /** 已加载 */
    Loaded = 2,
    /** 已释放 */
    Disposed = 3
}

/**
 * `SizeMode` 用负数表示"按父容器自适应"：
 * `-1` = 填满父容器，`-0.5` = 父容器的 50%。
 */
export class SizeMode {

    public static readonly FILL_WIDTH = -1
    public static readonly FILL_HEIGHT = -1

    public static fill(): vec2 {
        return vector2.fromValues(-1, -1)
    }

    public static custom(size: vec2 | number): vec2 {
        if (typeof size === "number") {
            return vector2.fromValues(size, size)
        }
        return size
    }

    /**
     * @param percent 0~1
     * @returns 负数，表示自适应比例
     */
    public static percentValue(percent: number): number {
        return -percent
    }

    public static percentSize(size: vec2): vec2 {
        return vector2.negate(vector2.create(), size)
    }

    public static isAutoSize(size: vec2 | number): boolean {
        return typeof size === "number" ? size < 0 : (size[0] < 0 || size[1] < 0)
    }
}

