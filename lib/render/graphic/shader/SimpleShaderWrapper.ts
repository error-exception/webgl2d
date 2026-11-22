import { Binds } from "../../Binds";
import { color } from "../../Color";
import type { WebGLRenderer } from "../../WebGLRenderer";
import type { Canvas } from "../../canvas/Canvas";
import { PrimitiveType } from "../../canvas/Command";
import { CommandCache } from "../../canvas/CommandCache";
import { Shader } from "../core/Shader";
import type { vec2 } from "../matrix/types";
import { SimpleUniform } from "../uniform/SimpleUniform";
import { UniformCache } from "../uniform/UniformCache";
import { ATTR_COLOR, ATTR_POSITION } from "./ShaderConstant";
import { ShaderSource } from "./ShaderSource";
import { ShaderWrapper, VerticesAddAction } from "./ShaderWrapper";

class SimpleVerticesAddAction extends VerticesAddAction {

    /**
     * 纯色几何：每个顶点带一个颜色（取自当前填充色），不需要纹理。
     *
     * 顶点数量决定图元类型：3 个为三角形，4 个为四边形；
     * `count` 直接记录顶点个数，与 `Canvas.nativeDraw` 的解释保持一致。
     */
    addVertex(canvas: Canvas, ...vertex: vec2[]) {
        if (vertex.length === 0) return

        const command = CommandCache.obtains(),
            uniform = UniformCache.obtains(this.shader),
            vertices = canvas.streamOf(this.shader).data,
            state = canvas.currentState,
            shader = this.shader as SimpleShaderWrapper,
            c = color.clone(state.fillColor)

        uniform.set(Binds.currentOrth(), state.globalAlpha)

        command.uniform = uniform
        command.shader = shader
        command.offset = Math.round(vertices.mark() / this.shader.stride)
        command.count = vertex.length
        command.primitiveType = vertex.length === 3 ? PrimitiveType.Triangle : PrimitiveType.Quad
        command.blend = state.blend
        command.texture = canvas.texture;

        for (let i = 0; i < vertex.length; i++) {
            vertices.pushVec2(vertex[i]).pushFloats(c[0], c[1], c[2], c[3])
        }

        canvas.commands.push(command)
    }

}

export class SimpleShaderWrapper extends ShaderWrapper {

    public addAction: SimpleVerticesAddAction = new SimpleVerticesAddAction(this)
    public uniform: SimpleUniform = new SimpleUniform(this)

    constructor(renderer: WebGLRenderer) {
        const gl = renderer.gl
        const shader = new Shader(gl, ShaderSource.Simple.vertex, ShaderSource.Simple.fragment)
        super(renderer, shader, [
            { name: ATTR_POSITION, count: 2, type: gl.FLOAT },
            { name: ATTR_COLOR, count: 4, type: gl.FLOAT }
        ]);
    }

}
