
import { Binds } from "../../Binds";
import type { Canvas } from "../../canvas/Canvas";
import { PrimitiveType } from "../../canvas/Command";
import { CommandCache } from "../../canvas/CommandCache";
import { color } from "../../Color";
import type { WebGLRenderer } from "../../WebGLRenderer";
import { Shader } from "../core/Shader";
import type { vec2 } from "../matrix/types";
import { DefaultUniform } from "../uniform/DefaultUniform";
import { UniformCache } from "../uniform/UniformCache";
import { ATTR_POSITION, ATTR_TEXCOORD } from "./ShaderConstant";
import { ShaderSource } from "./ShaderSource";
import {
    ShaderWrapper,
    VerticesAddAction
} from "./ShaderWrapper";

class DefaultShaderVerticesAddAction extends VerticesAddAction {

    /**
     * 顶点参数有两种形态：
     * - `(a, b, c)`：三角形，只给位置，UV 固定取白图左上角；
     * - `(a, b, c, d)`：四边形，UV 按左上/右上/左下/右下铺满；
     * - `(a, texA, b, texB, c, texC, d, texD)`：四边形，位置与 UV 交替。
     */
    public addVertex(canvas: Canvas, ...vertex: vec2[]) {

        if (vertex.length !== 3 && vertex.length !== 4 && vertex.length !== 8) return

        const command = CommandCache.obtains(),
            uniform = UniformCache.obtains(this.shader),
            vertices = canvas.streamOf(this.shader).data,
            state = canvas.currentState,
            shader = this.shader as DefaultShaderWrapper,
            c = color.clone(state.fillColor)

        c[3] *= state.globalAlpha

        uniform.set(Binds.currentOrth(), c, 0)

        command.uniform = uniform
        command.shader = shader
        command.offset = Math.round(vertices.mark() / this.shader.stride)
        command.blend = state.blend
        command.texture = canvas.texture;

        if (vertex.length === 3) {
            command.count = 3
            command.primitiveType = PrimitiveType.Triangle
            // 三角形没有 UV 来源，取纯色纹理区域的中心（0.5, 0.5）
            for (let i = 0; i < 3; i++) {
                vertices.pushVec2(vertex[i]).pushFloats(0.5, 0.5)
            }
        } else if (vertex.length === 4) {
            command.count = 4
            command.primitiveType = PrimitiveType.Quad
            vertices
                .pushVec2(vertex[0]).pushFloats(0, 0)
                .pushVec2(vertex[1]).pushFloats(1, 0)
                .pushVec2(vertex[2]).pushFloats(0, 1)
                .pushVec2(vertex[3]).pushFloats(1, 1)
        } else {
            command.count = 4
            command.primitiveType = PrimitiveType.Quad
            vertices.pushVec2s(...vertex)
        }

        canvas.commands.push(command)
    }
}

export class DefaultShaderWrapper extends ShaderWrapper {

    public addAction: DefaultShaderVerticesAddAction = new DefaultShaderVerticesAddAction(this)
    public uniform: DefaultUniform = new DefaultUniform(this);

    constructor(renderer: WebGLRenderer) {
        const gl = renderer.gl
        const shader = new Shader(gl, ShaderSource.Default.vertex, ShaderSource.Default.fragment)
        super(renderer, shader, [
            { name: ATTR_POSITION, count: 2, type: gl.FLOAT },
            { name: ATTR_TEXCOORD, count: 2, type: gl.FLOAT }
        ]);
    }

}
