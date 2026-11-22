import { Binds } from "../../Binds";
import { color } from "../../Color";
import type { WebGLRenderer } from "../../WebGLRenderer";
import type { Canvas } from "../../canvas/Canvas";
import { PrimitiveType } from "../../canvas/Command";
import { CommandCache } from "../../canvas/CommandCache";
import { Shader } from "../core/Shader";
import type { vec2 } from "../matrix/types";
import { AlphaTextureUniform } from "../uniform/AlphaTextureUniform";
import { UniformCache } from "../uniform/UniformCache";
import { ATTR_ALPHA, ATTR_POSITION, ATTR_TEXCOORD } from "./ShaderConstant";
import { ShaderSource } from "./ShaderSource";
import { ShaderWrapper, VerticesAddAction } from "./ShaderWrapper";

export interface AlphaTextureExtra {
    applyAlpha: number
}

class AlphaTextureVerticesAddAction extends VerticesAddAction {

    /**
     * 每个顶点额外带一个 alpha，用于文字逐字淡入之类的效果；
     * `canvas.extra.applyAlpha` 存在时优先于全局 alpha。
     */
    addVertex(canvas: Canvas, ...vertex: vec2[]) {
        const command = CommandCache.obtains();
        const uniform = UniformCache.obtains(this.shader)
        const vertices = canvas.streamOf(this.shader).data;
        const state = canvas.currentState
        const shader = this.shader as AlphaTextureShaderWrapper
        const extraAlpha = canvas.extra ? Reflect.get(canvas.extra, "applyAlpha") : undefined
        const alpha = extraAlpha !== undefined ? extraAlpha : state.globalAlpha

        const c = color.clone(state.fillColor)
        c[3] *= state.globalAlpha

        uniform.set(Binds.currentOrth(), 0)

        command.uniform = uniform
        command.shader = shader
        command.offset = Math.round(vertices.mark() / this.shader.stride)
        command.count = 4
        command.primitiveType = PrimitiveType.Quad
        command.blend = state.blend
        command.texture = canvas.texture;

        vertices
            .pushVec2(vertex[0]).pushFloats(0, 0, alpha)
            .pushVec2(vertex[1]).pushFloats(1, 0, alpha)
            .pushVec2(vertex[2]).pushFloats(0, 1, alpha)
            .pushVec2(vertex[3]).pushFloats(1, 1, alpha)

        canvas.commands.push(command)
    }

}

export class AlphaTextureShaderWrapper extends ShaderWrapper {

    public addAction: AlphaTextureVerticesAddAction = new AlphaTextureVerticesAddAction(this)
    public uniform: AlphaTextureUniform = new AlphaTextureUniform(this);

    constructor(renderer: WebGLRenderer) {
        const gl = renderer.gl
        const shader = new Shader(gl, ShaderSource.AlphaTexture.vertex, ShaderSource.AlphaTexture.fragment)
        super(renderer, shader, [
            { name: ATTR_POSITION, count: 2, type: gl.FLOAT },
            { name: ATTR_TEXCOORD, count: 2, type: gl.FLOAT },
            { name: ATTR_ALPHA, count: 1, type: gl.FLOAT }
        ]);
    }
}
