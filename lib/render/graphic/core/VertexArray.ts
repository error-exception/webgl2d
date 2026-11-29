import { type Bindable } from "./Bindable";
import { type Disposable } from "./Disposable";
import { byteCount, VertexAttribLayout } from "./VertexAttribLayout";

export class VertexArray implements Bindable, Disposable {

    private readonly rendererId: WebGLVertexArrayObject

    constructor(private gl: WebGL2RenderingContext) {
        this.rendererId = gl.createVertexArray()
        if (!this.rendererId)
            throw new Error("create vertex array error")
    }

    /**
     * 按布局配置顶点属性。
     *
     * @param layout 属性布局（顺序与字节步长）
     * @param baseByteOffset 该布局数据在共享 VBO 中的区域起始字节偏移；
     *        顶点地址 = baseByteOffset + index * stride，所以区域内的索引可以从 0 开始
     */
    public pointAttrib(layout: VertexAttribLayout, baseByteOffset: number = 0) {
        const gl = this.gl
        const elements = layout.elements
        let byteOffset = baseByteOffset
        for (let i = 0; i < elements.length; i++) {
            const element = elements[i]
            gl.enableVertexAttribArray(element.position)
            gl.vertexAttribPointer(
                element.position,
                element.count,
                element.type,
                element.normalized,
                layout.byteStride,
                byteOffset
            )
            byteOffset += element.count * byteCount(gl, element.type)
        }
    }

    public bind() {
        this.gl.bindVertexArray(this.rendererId)
    }

    public unbind() {
        this.gl.bindVertexArray(null)
    }

    public dispose() {
        this.gl.deleteVertexArray(this.rendererId)
    }

}
