// import { IndexBuffer } from "../core/IndexBuffer";
// import type { Disposable } from "../core/Disposable";
// import type { Bindable } from "../core/Bindable";
// import type { WebGLRenderer } from "../../WebGLRenderer";
// import type { Nullable } from "../../../type";
// import { Binds } from "../../Binds";

// class QuadIndexBuffer implements Disposable, Bindable {

//     public buffer: Nullable<IndexBuffer> = null
//     private renderer: Nullable<WebGLRenderer> = null
//     public maxAmountIndices: number = 0

//     public init(renderer: WebGLRenderer) {
//         if (!this.buffer) {
//             this.buffer = new IndexBuffer(renderer.gl)
//         }
//         this.renderer = renderer
//     }

//     public ensure(count: number) {
//         this.tryExtendTo(count)
//     }

//     public tryExtendTo(count: number) {
//         if (!this.buffer) {
//             throw new Error("index buffer is null")
//         }
//         const maxAmountIndices = this.maxAmountIndices
//         if (count > maxAmountIndices) {
//             const indices = new Uint32Array(count)
//             for (let i = 0, j = 0; j < count; i += 4, j += 6) {
//                 indices[j] = i
//                 indices[j + 1] = i + 1
//                 indices[j + 2] = i + 3
//                 indices[j + 3] = i + 3
//                 indices[j + 4] = i + 2
//                 indices[j + 5] = i
//             }
//             this.buffer.bufferData(indices)
//             this.maxAmountIndices = count
//         }
//     }

//     public bind() {
//         if (this.renderer && this.buffer) {
//             // this.renderer.bindIndexBuffer(this.buffer)
//             Binds.pushIndexBuffer(this.buffer)
//         }
//     }

//     public unbind() {
//         if (this.renderer && this.buffer) {
//             // this.renderer.unbindIndexBuffer(this.buffer)
//             Binds.popIndexBuffer()
//         }
//     }

//     private isDisposed = false
//     public dispose() {
//         if (!this.isDisposed) {
//             this.unbind()
//             this.buffer?.dispose()
//             this.renderer = null
//             this.isDisposed = true
//         }
//     }
// }

// export default new QuadIndexBuffer()
