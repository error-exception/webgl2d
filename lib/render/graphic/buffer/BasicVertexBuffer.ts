// import { VertexBuffer } from '../core/VertexBuffer'
// import type { Bindable } from "../core/Bindable";
// import type { Disposable } from "../core/Disposable";
// import type { WebGLRenderer } from "../../WebGLRenderer";
// import type { Nullable } from '../../../type';
// import { Arrays } from '../../../util/Arrays';
// import { Binds } from '../../Binds';
// import { PerformanceStatistics } from '../../PerformanceStatistics';

// /**
//  * todo: 复用 BasicVertexBuffer
//  */
// export class BasicVertexBuffer implements Bindable, Disposable {

//     protected size: number
//     private isInit = false
//     protected bufferData: Float32Array
//     protected buffer: Nullable<VertexBuffer> = null
//     protected isIndexBufferSet = false

//     /**
//      *
//      * @param renderer
//      * @param verticesCount 顶点数量
//      * @param stride 每个顶点的的元素数量
//      * @param usage
//      */
//     constructor(
//         protected renderer: WebGLRenderer,
//         verticesCount: number,
//         protected stride: number,
//         protected usage: number
//     ) {
//         this.size = verticesCount
//         this.bufferData = new Float32Array(verticesCount * this.stride)
//     }

//     public get elementCount() {
//         return this.size * this.stride
//     }

//     private readonly maxVerticesToEquals = 24

//     public setVertex(data: Float32Array) {
//         if (data.length <= this.maxVerticesToEquals) {
//             const bufferData = this.bufferData
//             // avoid copy if data is the same
//             if (Arrays.almostEquals(bufferData, data)) {
//                 return
//             }
//             Arrays.copyTo(data, 0, data.length, bufferData, 0)
//             this.buffer?.setBufferData(bufferData)
//         } else {
//             this.buffer?.setBufferData(data)
//         }
//     }

//     public upload(data: Float32Array) {
//         this.buffer?.setBufferData(data)
//     }

//     public updateRange(dstByteOffset: number, srcData: Float32Array, srcOffset: number, length?: number) {
//         this.buffer?.bufferSubData(dstByteOffset, srcData, srcOffset, length)
//     }

//     protected init() {
//         this.buffer = new VertexBuffer(this.renderer.gl, null, this.usage)
//         Binds.pushVertexBuffer(this.buffer)
//         this.buffer.setBufferData(this.bufferData)
//         Binds.popVertexBuffer()
//     }

//     public bind() {
//         if (!this.isInit) {
//             this.init()
//             this.isInit = true
//         }
//         if (this.buffer) {
//             Binds.pushVertexBuffer(this.buffer)
//         }
//     }

//     public unbind() {
//         if (this.buffer) {
//             Binds.popVertexBuffer()
//         }
//     }

//     protected toElements(vertices: number) {
//         return ~~vertices
//     }

//     protected toElementIndex(vertexIndex: number) {
//         return ~~vertexIndex
//     }

//     public draw() {
//         const gl = this.renderer.gl
//         PerformanceStatistics.recordGLDrawCall()
//         if (this.isIndexBufferSet) {
//             gl.drawElements(gl.TRIANGLES, this.toElements(this.size), gl.UNSIGNED_INT, 0)
//         } else {
//             gl.drawArrays(gl.TRIANGLES, 0, this.toElements(this.size))
//         }
//     }

//     public dispose() {
//         this.buffer?.dispose()
//     }

// }
