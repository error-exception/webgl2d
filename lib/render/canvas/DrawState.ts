import { Blend } from "../Blend";
import { color, type Color4 } from "../Color";
import { matrix3 } from "../graphic/matrix/mat3";
import type { mat3 } from "../graphic/matrix/types";
import { Shaders } from "../graphic/shader/Shaders";
import { ShaderWrapper } from "../graphic/shader/ShaderWrapper";

/**
 * Represents the drawing state of a Canvas, including transformation matrices,
 * colors, blending modes, and other rendering properties.
 */
export class DrawState {

    public fillColor: Color4 = color.White
    public previousAlpha: number = 1
    public globalAlpha: number = 1
    public blend: Blend = Blend.Normal
    public worldMatrix: mat3 = matrix3.create()
    public shader: ShaderWrapper = Shaders.Default
    // public vertexBuffer: BasicVertexBuffer = Buffers.SingleQuad

    public copy(): DrawState {
        const state = new DrawState()
        state.copyFrom(this)
        return state
    }

    /**
     * 把另一个状态复制到当前对象。
     *
     * `Canvas.save()` 复用状态下沉到对象池里，所以这里必须原地写入，
     * 不能重新分配 `worldMatrix`，否则热路径上每帧仍会产生垃圾。
     */
    public copyFrom(other: DrawState): void {
        this.fillColor = other.fillColor
        this.previousAlpha = other.globalAlpha
        this.globalAlpha = other.globalAlpha
        this.blend = other.blend
        matrix3.copy(this.worldMatrix, other.worldMatrix)
        this.shader = other.shader
        // this.vertexBuffer = other.vertexBuffer
    }

    public reset(): void {
        this.fillColor = color.White
        this.globalAlpha = 1
        this.previousAlpha = 1
        this.blend = Blend.Normal
        this.shader = Shaders.Default
        // this.vertexBuffer = Buffers.SingleQuad
        matrix3.identity(this.worldMatrix)
    }

}
