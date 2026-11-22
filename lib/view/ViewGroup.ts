import { View } from "./View"
import { Invalidation, InvalidationSource } from "../drawable/Invalidation"
import { LayoutMember } from "../layout/LayoutValue"
import { DisposableScheduler } from "../render/RenderScheduler"
import type { Canvas } from "../render/canvas/Canvas"
import { Shaders } from "../render/graphic/shader/Shaders"


/**
 * 容器视图：负责子节点的**布局**与**绘制顺序**。
 *
 * 与旧实现的关键差别：
 * - 只有一个 `children` 数组（旧版 `children` + `transformableChildren` 两份，靠手工
 *   `splice` 保持同步；`addViewAt` 时任何一次不同步都会让绘制顺序和变换顺序分叉）；
 * - 挂载/卸载直接复用 `Transformable.addChild/insertChild/removeChild`，父指针由树操作维护，
 *   `onChildChanged` 只留给子类处理自己的记账（Column/Row 的分桶）；
 * - `onLoad()` 补回 `super.onLoad()`（旧版空实现把 `invalidate(All)` 吞掉了）；
 * - 布局写位置用 `applyLayoutPosition()`，不回传失效，避免"每帧自我标脏 → 每帧重复排版"。
 */
export class ViewGroup extends View {

    /**
     * 子节点（类型收窄，存储复用 `Transformable.children`）。
     * 顺序即绘制顺序：后面的画在上面。
     */
    public declare readonly children: View[]

    /** 圆角裁剪半径；> 0 时用模板缓冲裁剪**子节点**。 */
    public clipRadius = 0

    private readonly childLayoutMember = new LayoutMember(Invalidation.Position | Invalidation.Size)

    constructor() {
        super()
        this.layoutList.push(this.childLayoutMember)
    }

    public onLoad(): void {
        super.onLoad()
    }

    // ════════════════════════════════════════════ 子节点管理

    public addView(view: View): void {
        this.addChild(view)
        this.onChildChanged(view, false)
        this.forceLayoutChildren()
    }

    public addViews(views: View[]): void {
        for (let i = 0; i < views.length; i++) {
            this.addChild(views[i])
            this.onChildChanged(views[i], false)
        }
        this.forceLayoutChildren()
    }

    public addViewAt(view: View, index: number): void {
        this.insertChild(view, index)
        this.onChildChanged(view, false)
        this.forceLayoutChildren()
    }

    public removeView(view: View): void {
        if (!this.removeChild(view)) return
        this.onChildChanged(view, true)
        this.forceLayoutChildren()
        DisposableScheduler.schedule(view)
    }

    /** 子类钩子：只处理自己的记账（父指针已由 `addChild/removeChild` 维护）。 */
    protected onChildChanged(_view: View, _isRemove: boolean): void {}

    // ════════════════════════════════════════════ 失效与更新

    public onWindowResize(): void {
        super.onWindowResize()
        const children = this.children
        for (let i = 0; i < children.length; i++) {
            children[i].onWindowResize()
        }
    }

    protected onInvalidate(invalidate: number, source: number): void {
        super.onInvalidate(invalidate, source)
        invalidate &= ~(Invalidation.Draw)
        const children = this.children
        for (let i = 0; i < children.length; i++) {
            children[i].invalidate(invalidate, InvalidationSource.Parent)
        }
    }

    public update(): void {
        this.doLayout()
        super.update()
    }

    public onUpdate(): void {
        super.onUpdate()
        const children = this.children
        for (let i = 0; i < children.length; i++) {
            children[i].update()
        }
    }

    private doLayout(): void {
        if (!this.childLayoutMember.isValid()) {
            this.onLayoutChildren()
            this.childLayoutMember.validate()
        }
    }

    private forceLayoutChildren(): void {
        this.onLayoutChildren()
        this.childLayoutMember.validate()
    }

    // ════════════════════════════════════════════ 绘制

    protected drawChildren(canvas: Canvas): void {
        const isClipped = this.clipRadius > 0

        if (isClipped) {
            const width = this.width
            const height = this.height
            // 半径上限取**短边**的一半：取长边会让 drawRoundRect 内部出现负宽高（反向四边形）。
            const radius = Math.min(this.clipRadius, Math.min(width, height) / 2)

            // 掩码形状只用 Mask shader 登记这一段，restore 之后恢复原来的 shader，
            // 因此下面的 children 仍然用原来的 shader 绘制。
            canvas.save()
            canvas.useShader(Shaders.Mask)
            canvas.beginMask()
            canvas.drawRoundRect(0, 0, width, height, radius)
            canvas.endMask()
            canvas.restore()
        }

        const children = this.children
        for (let i = 0; i < children.length; i++) {
            children[i].draw(canvas)
        }

        if (isClipped) {
            canvas.disableMask()
        }
    }

    // ════════════════════════════════════════════ 布局

    protected onLayoutChildren(): void {
        const children = this.children
        const parentWidth = this.width
        const parentHeight = this.height

        for (let i = 0; i < children.length; i++) {
            const child = children[i]
            const anchor = child.anchor
            const childWidth = child.width
            const childHeight = child.height
            const childX = parentWidth * anchor[0] - childWidth * anchor[0]
            const childY = parentHeight * anchor[1] - childHeight * anchor[1]
            child.applyLayoutPosition(childX, childY)
        }
    }

    // ════════════════════════════════════════════ 销毁

    protected onDispose(): void {
        super.onDispose()
        const children = this.children
        for (let i = 0; i < children.length; i++) {
            children[i].dispose()
        }
        children.length = 0
    }
}
