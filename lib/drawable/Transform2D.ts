import { vector2 } from "../render/graphic/matrix/vec2"
import type { vec2, mat3 } from "../render/graphic/matrix/types"
import { matrix3 } from "../render/graphic/matrix/mat3"
import { almostEquals } from "../util/misc"


/** `toLocalMatrix` 内部临时量；只在函数体内用完即弃 */
const scratch = vector2.create()

/**
 * 2D 变换的**唯一真值**。
 *
 * 字段按"写入者"而非数学相关性分组：
 *
 * | 组 | 字段 | 写入者 | 改它要不要重新布局 |
 * |---|---|---|---|
 * | 布局组 | `layoutX/Y`、`width/height` | layout（`ViewGroup.onLayoutChildren` / 尺寸解析） | 要 |
 * | 变换组 | `offsetX/Y`、`scaleX/Y`、`rotation`、`pivotX/Y` | 手势 / 动画 / 开发者 | 不要 |
 *
 * 这样切分后，`offset`（绘制偏移）不会被布局覆写，`layout`（布局位置）也不会被动画冲掉。
 *
 * 坐标约定（与 `matrix3` / `vec2.transformMat3` 一致）：
 * - `mat3` 列主序、列向量 `p' = M · p`；
 * - `M = T(layout + offset) · T(pivot·size) · R(rotation) · S(scale) · T(-pivot·size)`。
 *
 * 当 `offset = 0, scale = 1, rotation = 0, pivot = 0` 时退化为纯 `T(layout)`，
 * 与旧 `Transformable.updateLocalMatrix` 的调用序列逐位等价（视觉零回归）。
 */
export class Transform2D {
    private _layoutX = 0
    private _layoutY = 0
    private _width = 0
    private _height = 0

    private _offsetX = 0
    private _offsetY = 0
    private _scaleX = 1
    private _scaleY = 1
    private _rotation = 0
    private _pivotX = 0
    private _pivotY = 0

    private _version = 0

    public get version() {
        return this._version
    }

    private bump() {
        this._version++
    }

    public get layoutX() {
        return this._layoutX
    }

    public get layoutY() {
        return this._layoutY
    }

    public get width() {
        return this._width
    }

    public get height() {
        return this._height
    }

    public setLayoutPosition(x: number, y: number) {
        if (almostEquals(this._layoutX, x) && almostEquals(this._layoutY, y)) {
            return
        }
        this._layoutX = x;
        this._layoutY = y;
        this.bump()
    }

    public setSize(w: number, h: number) {
        if (almostEquals(this._width, w) && almostEquals(this._height, h)) {
            return
        }
        this._width = w;
        this._height = h;
        this.bump();
    }

    public get offsetX() {
        return this._offsetX
    }

    public set offsetX(x: number) {
        if (almostEquals(this._offsetX, x)) return
        this._offsetX = x;
        this.bump()
    }

    public get offsetY() {
        return this._offsetY
    }

    public set offsetY(y: number) {
        if (almostEquals(this._offsetY, y)) return
        this._offsetY = y
        this.bump()
    }

    public get scaleX() {
        return this._scaleX
    }

    public set scaleX(x: number) {
        if (almostEquals(this._scaleX, x)) return
        this._scaleX = x
        this.bump()
    }

    public get scaleY() {
        return this._scaleY
    }

    public set scaleY(y: number) {
        if (almostEquals(this._scaleY, y)) return
        this._scaleY = y;
        this.bump()
    }

    public get rotation() {
        return this._rotation
    }

    public set rotation(r: number) {
        if (almostEquals(this._rotation, r)) return
        this._rotation = r;
        this.bump();
    }

    public get pivotX() {
        return this._pivotX
    }

    public set pivotX(x: number) {
        if (almostEquals(this._pivotX, x)) return
        this._pivotX = x;
        this.bump();
    }

    public get pivotY() {
        return this._pivotY
    }

    public set pivotY(y: number) {
        if (almostEquals(this._pivotY, y)) return
        this._pivotY = y;
        this.bump();
    }

    // ──────────────────────────────────────────── 向量形式（便于迁移旧 API）

    /** 绘制偏移，等价于旧的 `translate`。 */
    public get offset(): vec2 {
        return vector2.fromValues(this._offsetX, this._offsetY)
    }

    public set offset(v: vec2) {
        this.setOffset(v[0], v[1])
    }

    public setOffset(x: number, y: number) {
        if (almostEquals(this._offsetX, x) && almostEquals(this._offsetY, y)) return
        this._offsetX = x
        this._offsetY = y
        this.bump()
    }

    public get scale(): vec2 {
        return vector2.fromValues(this._scaleX, this._scaleY)
    }

    public set scale(v: vec2) {
        this.setScale(v[0], v[1])
    }

    public setScale(x: number, y: number) {
        if (almostEquals(this._scaleX, x) && almostEquals(this._scaleY, y)) return
        this._scaleX = x
        this._scaleY = y
        this.bump()
    }

    public get pivot(): vec2 {
        return vector2.fromValues(this._pivotX, this._pivotY)
    }

    public set pivot(v: vec2) {
        this.setPivot(v[0], v[1])
    }

    public setPivot(x: number, y: number) {
        if (almostEquals(this._pivotX, x) && almostEquals(this._pivotY, y)) return
        this._pivotX = x
        this._pivotY = y
        this.bump()
    }

    /** 旋转，弧度（`rotation` 的别名，便于从"角度制"迁移时对照）。 */
    public get rotationRadians() {
        return this._rotation
    }

    public set rotationRadians(r: number) {
        this.rotation = r
    }

    public get rotationDegrees() {
        return this._rotation * 180 / Math.PI
    }

    public set rotationDegrees(deg: number) {
        this.rotation = deg * Math.PI / 180
    }

    /** 枢轴点在自身矩形内的像素坐标。 */
    public get pivotPointX() {
        return this._pivotX * this._width
    }

    public get pivotPointY() {
        return this._pivotY * this._height
    }

    /** 是否含"非平移"成分；`toLocalMatrix` 的快路径判定与诊断用。 */
    public get hasNonTranslation() {
        return this._rotation !== 0 ||
            this._scaleX !== 1 || this._scaleY !== 1 ||
            this._pivotX !== 0 || this._pivotY !== 0
    }

    /**
     * 合成 local 矩阵写入 `out`（长度 ≥ 9）。
     *
     * 纯平移走快路径：不调 gl-matrix、不碰临时量。绝大多数 View 只平移，
     * 这条路径省掉每帧每节点 3~5 次矩阵乘法。
     */
    public toLocalMatrix(out: mat3) {
        const tx = this._layoutX + this._offsetX
        const ty = this._layoutY + this._offsetY

        if (!this.hasNonTranslation) {
            out[0] = 1; out[1] = 0; out[2] = 0
            out[3] = 0; out[4] = 1; out[5] = 0
            out[6] = tx; out[7] = ty; out[8] = 1
            return
        }

        const px = this._pivotX * this._width
        const py = this._pivotY * this._height
        const hasPivot = px !== 0 || py !== 0

        matrix3.identity(out)
        scratch[0] = tx; scratch[1] = ty
        matrix3.translate(out, out, scratch)
        if (hasPivot) {
            scratch[0] = px; scratch[1] = py
            matrix3.translate(out, out, scratch)
        }
        if (this._rotation !== 0) {
            matrix3.rotate(out, out, this._rotation)
        }
        if (this._scaleX !== 1 || this._scaleY !== 1) {
            scratch[0] = this._scaleX; scratch[1] = this._scaleY
            matrix3.scale(out, out, scratch)
        }
        if (hasPivot) {
            scratch[0] = -px; scratch[1] = -py
            matrix3.translate(out, out, scratch)
        }
    }

    public toString() {
        return `Transform2D(layout=${this._layoutX},${this._layoutY} size=${this._width}x${this._height} ` +
            `offset=${this._offsetX},${this._offsetY} scale=${this._scaleX},${this._scaleY} ` +
            `rot=${this._rotation} pivot=${this._pivotX},${this._pivotY} v=${this._version})`
    }
}
