import type { Canvas } from "../render/canvas/Canvas"

/**
 * 能被 `Canvas` 绘制的东西。
 *
 * 之前这里是一条空文件 + `Drawable2`（`save/onDraw/restore`）+ `ViewDrawable`
 * （矩阵计算 / canvas 状态 / 命中四边形三合一）两层继承，但三层里没有一层提供抽象价值：
 * `ViewDrawable` 里 90% 的逻辑都是"只有 View 才会用"的。
 *
 * 现在收口成一个**接口**：
 * - `View` 直接实现它（矩阵 push/pop、着色、alpha、blend 都在 `View.draw()` 里）；
 * - 将来要做粒子/精灵批渲染，实现同一个接口即可，不需要继承 View。
 *
 * 约定：实现者负责自己 `canvas.save()/restore()`，且必须保证**成对**——
 * `Canvas.save/restore` 不是事务式的，漏一次 restore 会污染后续所有绘制。
 */
export interface Drawable {

    /** 绘制自身（含子节点，如果有）。 */
    draw(canvas: Canvas): void

    /** 是否参与绘制（不可见的对象应返回 false，以便父容器/帧循环跳过）。 */
    readonly isDrawable: boolean
}
