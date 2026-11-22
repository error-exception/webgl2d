import { matrix3 } from "../render/graphic/matrix/mat3"
import { vector2 } from "../render/graphic/matrix/vec2"
import type { Blend } from "../render/Blend"
import type { Color4 } from "../render/Color"
import type { mat3, vec2 } from "../render/graphic/matrix/types"
import type { Nullable } from "../type"
import { Appearance } from "./Appearance"
import { Transform2D } from "./Transform2D"


/** 坐标换算用的临时量；只在函数体内用完即弃 */
const scratch = vector2.create()

/**
 * 可变换节点：树 + 矩阵缓存。
 *
 * # 与旧实现的差别
 * 旧版用 `transformationChanged: boolean` 做脏标记，并且靠
 * `updateWorldMatrixRecursively()` 把"父节点变了"这件事**推**给每个子节点。这带来三个问题：
 * 1. 标记由谁清、什么时候清是隐式的（`View.translateX` 的 `almostEquals` 写反，就把
 *    "该清"变成"该设"，平移动画直接失效）；
 * 2. 每帧都要遍历整棵树推标记，即使什么都没变；
 * 3. 子节点的"输入"（`_translate`/`actualOrigin`）是在绘制阶段才写入的，导致变换慢一帧。
 *
 * 现在改成**版本快照**模型：
 * - `transform.version`：自己的真值版本（3.1 负责递增）；
 * - `_worldVersion`：本地矩阵重算时递增；
 * - 判定"要不要重算" = 自己的 version 没变 **且** 父节点的 `_worldVersion` 没变。
 *
 * 因此：
 * - **值变化永远不碰子节点**（子节点自己会发现父版本变了）；
 * - 不需要 `updateWorldMatrixRecursively()`，绘制时按需 `ensureWorld()` 即可；
 * - 不存在"清标记"这个动作，也就不存在清早/清晚的时序 bug。
 *
 * 唯一会递归子树的是**结构变化**（挂载/卸载/换父节点）：那种情况下新父节点的
 * `_worldVersion` 可能凑巧等于旧值，必须显式把子树置为"从未计算"。
 * 结构变化是低频操作，O(子树) 可以接受。
 */
export class Transformable {

    /** 变换真值。写它只影响矩阵，不影响布局。 */
    public readonly transform = new Transform2D()
    /** 外观真值。与矩阵版本完全独立，改 alpha/color 不会让矩阵变脏。 */
    public readonly appearance = new Appearance()

    /** 父节点。由 `addChild/removeChild` 维护，不要手写。 */
    public parent: Nullable<Transformable> = null
    /** 子节点。顺序即绘制顺序（后画的在上）。 */
    public readonly children: Transformable[] = []

    /** 本地矩阵（父空间 → 本地）。只读约定；需要最新值先 `ensureWorld()`。 */
    public readonly localMatrix: mat3 = matrix3.identity(matrix3.create())
    /** 世界矩阵。只读约定；需要最新值先 `ensureWorld()`。 */
    public readonly worldMatrix: mat3 = matrix3.identity(matrix3.create())
    private readonly inverseWorldMatrix: mat3 = matrix3.identity(matrix3.create())

    // ── 版本快照
    private worldVersionInternal = -1
    private localVersionUsed = -1
    private parentVersionUsed = -1
    private inverseVersion = -1
    private invertible = true

    /** 诊断计数：`ensureCalls` 与 `recomputes` 的差值就是缓存命中数。 */
    public static readonly stats = {ensureCalls: 0, recomputes: 0}

    // ════════════════════════════════════════════ 矩阵

    /** 本地/世界矩阵的重算次数（单调递增）。 */
    public get worldVersion(): number {
        return this.worldVersionInternal
    }

    /** 世界矩阵的逆。取用时才计算（绘制路径完全不需要它）。 */
    public get invertWorldMatrix(): mat3 {
        this.ensureInverseMatrix()
        return this.inverseWorldMatrix
    }

    /** 世界矩阵是否可逆（缩放为 0 时为 false）。 */
    public get isInvertible(): boolean {
        this.ensureInverseMatrix()
        return this.invertible
    }

    /**
     * 子类钩子：在版本比较**之前**把"还没同步进 transform 的布局结果"写进去。
     * `View` 用它触发尺寸解析（尺寸会影响 pivot 换算）。
     */
    protected onBeforeEnsureWorld(): void {}

    /**
     * 确保 `localMatrix` / `worldMatrix` 与真值一致。只在需要矩阵时调用
     * （绘制、命中测试），不要每帧遍历整棵树刷新。
     *
     * @returns 是否真的重算过
     */
    public ensureWorld(): boolean {
        this.onBeforeEnsureWorld()
        Transformable.stats.ensureCalls++

        // ① 先保证父节点最新：绘制顺序是父先子后，这一步通常只做一次比较
        const parent = this.parent
        if (parent !== null) parent.ensureWorld()
        const parentVersion = parent === null ? 0 : parent.worldVersionInternal

        // ② 三重比较：从未算过 / 自己的真值变了 / 父的世界矩阵变了
        if (this.worldVersionInternal >= 0 &&
            this.localVersionUsed === this.transform.version &&
            this.parentVersionUsed === parentVersion) {
            return false
        }

        // ③ 重算
        this.transform.toLocalMatrix(this.localMatrix)
        if (parent !== null) {
            matrix3.multiply(this.worldMatrix, parent.worldMatrix, this.localMatrix)
        } else {
            matrix3.copy(this.worldMatrix, this.localMatrix)
        }

        // ④ 记录快照
        this.localVersionUsed = this.transform.version
        this.parentVersionUsed = parentVersion
        this.worldVersionInternal++
        Transformable.stats.recomputes++
        return true
    }

    /** 本地坐标 → 世界坐标。 */
    public localToWorld(x: number, y: number, out: vec2): void {
        this.ensureWorld()
        scratch[0] = x
        scratch[1] = y
        vector2.transformMat3(out, scratch, this.worldMatrix)
    }

    /**
     * 世界坐标 → 本地坐标（命中测试用）。
     * @returns false 表示矩阵不可逆（例如缩放为 0），此时 `out` 被置 0
     */
    public worldToLocal(x: number, y: number, out: vec2): boolean {
        this.ensureInverseMatrix()
        if (!this.invertible) {
            out[0] = 0
            out[1] = 0
            return false
        }
        scratch[0] = x
        scratch[1] = y
        vector2.transformMat3(out, scratch, this.inverseWorldMatrix)
        return true
    }

    private ensureInverseMatrix(): void {
        this.ensureWorld()
        if (this.inverseVersion === this.worldVersionInternal) return
        this.invertible = matrix3.invert(this.inverseWorldMatrix, this.worldMatrix) !== null
        this.inverseVersion = this.worldVersionInternal
    }

    // ════════════════════════════════════════════ 树

    public addChild(child: Transformable): void {
        this.insertChild(child, this.children.length)
    }

    /** 插入到指定位置（`ViewGroup.addViewAt` 用，保持顺序 = 绘制顺序 = z 序）。 */
    public insertChild(child: Transformable, index: number): void {
        if (child === this) {
            throw new Error("Transformable.insertChild: cannot add self as child")
        }
        if (child.parent !== null) child.parent.removeChild(child)
        const at = Math.max(0, Math.min(index, this.children.length))
        child.parent = this
        this.children.splice(at, 0, child)
        child.invalidateWorldSubtree()
    }

    /** @returns 是否真的移除了 */
    public removeChild(child: Transformable): boolean {
        const index = this.children.indexOf(child)
        if (index < 0) return false
        this.children.splice(index, 1)
        child.parent = null
        child.invalidateWorldSubtree()
        return true
    }

    /**
     * 结构变化（换父/挂载/卸载）时把子树置为"从未计算"。
     * 这是**唯一**会递归改子节点状态的地方。
     */
    private invalidateWorldSubtree(): void {
        this.worldVersionInternal = -1
        this.localVersionUsed = -1
        this.parentVersionUsed = -1
        this.inverseVersion = -1
        for (let i = 0; i < this.children.length; i++) {
            this.children[i].invalidateWorldSubtree()
        }
    }

    // ════════════════════════════════════════════ 变换组转发（Transform2D）

    /** 绘制偏移（等价于旧 API 的 `translate`）。 */
    public get translate(): vec2 {
        return this.transform.offset
    }

    public set translate(t: vec2) {
        this.transform.offset = t
    }

    public get translateX(): number {
        return this.transform.offsetX
    }

    public set translateX(x: number) {
        this.transform.offsetX = x
    }

    public get translateY(): number {
        return this.transform.offsetY
    }

    public set translateY(y: number) {
        this.transform.offsetY = y
    }

    /** `translate` 的正名。 */
    public get offset(): vec2 {
        return this.transform.offset
    }

    public set offset(v: vec2) {
        this.transform.offset = v
    }

    public get offsetX(): number {
        return this.transform.offsetX
    }

    public set offsetX(x: number) {
        this.transform.offsetX = x
    }

    public get offsetY(): number {
        return this.transform.offsetY
    }

    public set offsetY(y: number) {
        this.transform.offsetY = y
    }

    /** 标量版本，避免调用处为了传 vec2 而分配临时数组。 */
    public setOffset(x: number, y: number): void {
        this.transform.setOffset(x, y)
    }

    public get scale(): vec2 {
        return this.transform.scale
    }

    public set scale(v: vec2) {
        this.transform.scale = v
    }

    public get scaleX(): number {
        return this.transform.scaleX
    }

    public set scaleX(x: number) {
        this.transform.scaleX = x
    }

    public get scaleY(): number {
        return this.transform.scaleY
    }

    public set scaleY(y: number) {
        this.transform.scaleY = y
    }

    public setScale(x: number, y: number = x): void {
        this.transform.setScale(x, y)
    }

    /** 旋转，弧度。旧 API 的名字。 */
    public get rotate(): number {
        return this.transform.rotation
    }

    public set rotate(r: number) {
        this.transform.rotation = r
    }

    public get rotation(): number {
        return this.transform.rotation
    }

    public set rotation(r: number) {
        this.transform.rotation = r
    }

    public get rotationDegrees(): number {
        return this.transform.rotationDegrees
    }

    public set rotationDegrees(deg: number) {
        this.transform.rotationDegrees = deg
    }

    /** 旋转/缩放中心（归一化）。 */
    public get pivot(): vec2 {
        return this.transform.pivot
    }

    public set pivot(v: vec2) {
        this.transform.pivot = v
    }

    public get pivotX(): number {
        return this.transform.pivotX
    }

    public set pivotX(x: number) {
        this.transform.pivotX = x
    }

    public get pivotY(): number {
        return this.transform.pivotY
    }

    public set pivotY(y: number) {
        this.transform.pivotY = y
    }

    public setPivot(x: number, y: number): void {
        this.transform.setPivot(x, y)
    }

    /** `pivot` 的旧名字（`TextButton` 等在用）。 */
    public get origin(): vec2 {
        return this.transform.pivot
    }

    public set origin(v: vec2) {
        this.transform.pivot = v
    }

    // ════════════════════════════════════════════ 外观转发（Appearance）

    public get alpha(): number {
        return this.appearance.alpha
    }

    public set alpha(a: number) {
        this.appearance.alpha = a
    }

    public get color(): Color4 {
        return this.appearance.color
    }

    public set color(c: Color4) {
        this.appearance.color = c
    }

    public get colorR(): number {
        return this.appearance.colorR
    }

    public set colorR(r: number) {
        this.appearance.colorR = r
    }

    public get colorG(): number {
        return this.appearance.colorG
    }

    public set colorG(g: number) {
        this.appearance.colorG = g
    }

    public get colorB(): number {
        return this.appearance.colorB
    }

    public set colorB(b: number) {
        this.appearance.colorB = b
    }

    public get colorA(): number {
        return this.appearance.colorA
    }

    public set colorA(a: number) {
        this.appearance.colorA = a
    }

    public get blend(): Blend {
        return this.appearance.blend
    }

    public set blend(b: Blend) {
        this.appearance.blend = b
    }

    // ════════════════════════════════════════════ 尺寸（基类无布局）

    /** 基类没有布局概念，尺寸只反映 `transform` 里缓存的解析结果。 */
    public get width(): number {
        return this.transform.width
    }

    public set width(_w: number) {}

    public get height(): number {
        return this.transform.height
    }

    public set height(_h: number) {}

    public get size(): vec2 {
        return vector2.fromValues(this.transform.width, this.transform.height)
    }

    public set size(_s: vec2) {}

    // ════════════════════════════════════════════ 工具

    public apply(block: (t: this) => void): this {
        block(this)
        return this
    }

    public run<T>(block: (t: this) => T): T {
        return block(this)
    }

    /**
     * @deprecated 不需要主动刷新；绘制时按需 `ensureWorld()` 即可。
     */
    public updateWorldMatrix(): boolean {
        return this.ensureWorld()
    }

    /**
     * @deprecated 不需要主动刷新整棵树；保留只为兼容旧调用。
     */
    public updateWorldMatrixRecursively(): void {
        this.ensureWorld()
        for (let i = 0; i < this.children.length; i++) {
            this.children[i].updateWorldMatrixRecursively()
        }
    }
}
