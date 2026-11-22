
import { Binds } from "../../Binds";
import type { Canvas } from "../../canvas/Canvas";
import { PrimitiveType } from "../../canvas/Command";
import { CommandCache } from "../../canvas/CommandCache";
import type { WebGLRenderer } from "../../WebGLRenderer";
import { Shader } from "../core/Shader";
import type { vec2 } from "../matrix/types";
import { MaskUniform } from "../uniform/MaskUniform";
import { UniformCache } from "../uniform/UniformCache";
import { ATTR_POSITION, ATTR_TEXCOORD } from "./ShaderConstant";
import { ShaderSource } from "./ShaderSource";
import {
    ShaderWrapper,
    VerticesAddAction
} from "./ShaderWrapper";

class MaskShaderVerticesAddAction extends VerticesAddAction {

    /**
     * 掩码只支持四边形：圆角由纹理的 alpha 决定，片元里丢弃 alpha < 0.1 的像素，
     * 因此写进模板的形状本身就是抗锯齿边界。
     */
    addVertex(canvas: Canvas, ...vertex: vec2[]): void {

        if (vertex.length !== 4 && vertex.length !== 8) return

        const command = CommandCache.obtains(),
            uniform = UniformCache.obtains(this.shader),
            vertices = canvas.streamOf(this.shader).data,
            state = canvas.currentState,
            shader = this.shader as MaskShaderWrapper

        uniform.set(Binds.currentOrth(), 0)

        command.uniform = uniform
        command.shader = shader
        command.texture = canvas.texture
        command.count = 4
        command.blend = state.blend
        command.primitiveType = PrimitiveType.Quad
        command.offset = Math.round(vertices.mark() / this.shader.stride)

        if (vertex.length === 4) {
            vertices
                .pushVec2(vertex[0]).pushFloats(0, 0)
                .pushVec2(vertex[1]).pushFloats(1, 0)
                .pushVec2(vertex[2]).pushFloats(0, 1)
                .pushVec2(vertex[3]).pushFloats(1, 1)
        } else {
            vertices.pushVec2s(...vertex)
        }

        canvas.commands.push(command)
    }

}

export class MaskShaderWrapper extends ShaderWrapper {

    public addAction: MaskShaderVerticesAddAction = new MaskShaderVerticesAddAction(this)
    public uniform: MaskUniform = new MaskUniform(this);

    constructor(renderer: WebGLRenderer) {
        const gl = renderer.gl
        const shader = new Shader(gl, ShaderSource.Mask.vertex, ShaderSource.Mask.fragment)
        super(renderer, shader, [
            { name: ATTR_POSITION, count: 2, type: gl.FLOAT },
            { name: ATTR_TEXCOORD, count: 2, type: gl.FLOAT }
        ]);
    }
}
