import type { int } from "../../../type";
import { Binds } from "../../Binds";
import type { Canvas } from "../../canvas/Canvas";
import type { WebGLRenderer } from "../../WebGLRenderer";
import type { Bindable } from "../core/Bindable";
import type { Disposable } from "../core/Disposable";
import type { Shader } from "../core/Shader";
import { VertexArray } from "../core/VertexArray";
import { VertexAttribLayout } from "../core/VertexAttribLayout";
import type { vec2 } from "../matrix/types";
import { EmptyUniformWrapper, type UniformWrapper } from "../uniform/UniformWrapper";

export interface AttribLayout {
    name: string
    /** gl.FLOAT etc */
    type: number
    count: number
}


export class VerticesAddAction {

    constructor(public shader: ShaderWrapper) {}

    public addVertex(_canvas: Canvas, ..._vertex: vec2[]): void {}

}

export class ShaderWrapper implements Bindable, Disposable {

    public stride: int = 0
    public attribLayout: VertexAttribLayout
    public vertexArray: VertexArray

    public addAction: VerticesAddAction = new VerticesAddAction(this)

    /** 上一次配置属性指针时使用的区域字节基址，-1 表示尚未配置 */
    private attribBase: int = -1

    /**
     * This property just associate correspond shader, just for clone.
     * If want shader pass uniform values, should call `use(uniform: UniformWrapper)` method
     */
    public uniform: UniformWrapper = new EmptyUniformWrapper(this)

    constructor(
        public renderer: WebGLRenderer,
        public shader: Shader,
        public shaderAttributes: AttribLayout[]
    ) {
        shader.bind()
        const gl = renderer.gl
        this.attribLayout = new VertexAttribLayout(gl)
        this.vertexArray = new VertexArray(gl)

        for (let i: int = 0; i < shaderAttributes.length; i++) {

            const attr: AttribLayout = shaderAttributes[i]
            const position: int = shader.getAttributeLocation(attr.name)

            if (attr.type == gl.FLOAT) {
                this.attribLayout.pushFloat(position, attr.count)
            } else if (attr.type === gl.UNSIGNED_BYTE) {
                this.attribLayout.pushUbyte(position, attr.count)
            } else if (attr.type === gl.UNSIGNED_INT) {
                this.attribLayout.pushUint(position, attr.count)
            }

            this.stride += attr.count
        }

        shader.unbind()
    }

    public bind() {
        Binds.pushShader(this.shader)
        Binds.pushVertexArray(this.vertexArray)
    }

    public unbind() {
        Binds.popShader()
        Binds.popVertexArray()
    }

    /**
     * 上传 uniform 并配置顶点属性。
     *
     * @param uniform 本条命令的 uniform 快照
     * @param baseByteOffset 顶点流在共享 VBO 中的区域起始字节偏移。
     *        顶点地址 = baseByteOffset + index * stride，因此各条流内部索引都能从 0 开始；
     *        只有基址变化时才需要重新配置 VAO 的属性指针。
     */
    public use(uniform: UniformWrapper, baseByteOffset: int = 0) {
        uniform.upload()
        if (this.attribBase !== baseByteOffset) {
            this.vertexArray.pointAttrib(this.attribLayout, baseByteOffset)
            this.attribBase = baseByteOffset
        }
    }

    public dispose() {
        this.shader.dispose()
        this.vertexArray.dispose()
    }

}
