import {color, type Color4} from "../render/Color";
import { almostEquals } from "../util/misc";
import {Blend} from "../render/Blend";

/**
 * 外观状态：alpha / color / blend。
 *
 * 为什么要从"变换"里拆出来：
 * 这些字段不影响矩阵。如果和 `Transform2D` 共用一个 version，**每帧淡入淡出都会把
 * 矩阵标脏**，结果是"动画中的 View 每帧重算 local/world/inverse"——纯粹的白烧。
 * 拆开之后两条失效通路互不干扰：改 alpha 只会让外观版本变化，矩阵缓存完全不受影响。
 *
 * 颜色用**可变数组 + 引用式读取**：
 * - `color` getter 返回克隆，防止外部就地改写内部状态；
 * - `colorRef` 给绘制路径用（`canvas.setColor`），零拷贝；
 * - `colorR/G/B/A` 是动画用的分量通道（`TransformTransition.colorTo` 通过它们写值）。
 */
export class Appearance {

    private _alpha = 1
    private readonly _color: Color4 = color.clone(color.Black)
    private _blend: Blend = Blend.Normal
    private _version = 0

    /** 外观版本号；与矩阵版本号互不影响。 */
    public get version(): number {
        return this._version
    }

    private bump(): void {
        this._version++
    }

    public get alpha(): number {
        return this._alpha
    }

    public set alpha(a: number) {
        if (almostEquals(this._alpha, a)) return
        this._alpha = a
        this.bump()
    }

    /** 返回克隆，修改它不会影响本对象。 */
    public get color(): Color4 {
        return color.clone(this._color)
    }

    public set color(c: Color4) {
        const cur = this._color
        if (cur[0] === c[0] && cur[1] === c[1] && cur[2] === c[2] && cur[3] === c[3]) return
        color.copy(cur, c)
        this.bump()
    }

    /** 内部引用，供 `canvas.setColor()` 直接使用；**不要就地修改**。 */
    public get colorRef(): Color4 {
        return this._color
    }

    public get colorR(): number {
        return this._color[0]
    }

    public set colorR(r: number) {
        if (almostEquals(this._color[0], r)) return
        this._color[0] = r
        this.bump()
    }

    public get colorG(): number {
        return this._color[1]
    }

    public set colorG(g: number) {
        if (almostEquals(this._color[1], g)) return
        this._color[1] = g
        this.bump()
    }

    public get colorB(): number {
        return this._color[2]
    }

    public set colorB(b: number) {
        if (almostEquals(this._color[2], b)) return
        this._color[2] = b
        this.bump()
    }

    public get colorA(): number {
        return this._color[3]
    }

    public set colorA(a: number) {
        if (almostEquals(this._color[3], a)) return
        this._color[3] = a
        this.bump()
    }

    public get blend(): Blend {
        return this._blend
    }

    public set blend(b: Blend) {
        if (this._blend === b) return
        this._blend = b
        this.bump()
    }

    public toString(): string {
        return `Appearance(alpha=${this._alpha} color=[${this._color.join(", ")}] blend=${this._blend} v=${this._version})`
    }
}
