
// import type { int } from "../../../type"
// import type { UniformWrapper } from "./UniformWrapper"

// /**
//  * Fake Buffer, Just store some uniform values
//  */
// export class UniformBuffer {

//     public buffer: UniformWrapper[] = []
//     private cursor: int = 0

//     public push(value: UniformWrapper): int {
//         const current = this.buffer[this.cursor]
//         if (current.sameUniform(value)) {
//             return this.cursor
//         }

//         if (this.cursor >= this.buffer.length) {
//             this.buffer.push(value)
//             this.cursor++
//         } else {
//             this.buffer[this.cursor++] = value
//         }

//         return this.cursor
//     }

//     // public mark() {
//     //     return this.cursor;
//     // }

//     public reset() {
//         this.cursor = 0
//     }

//     // public number(index: int) {
//     //     this.ensureIndex(index)
//     //     const value = this.buffer[index]
//     //     if (typeof value === 'number') {
//     //         return this.buffer[index] as number
//     //     }
//     //     throw new Error('Wrong data type found, value=' + value)
//     // }

//     // public array(index: int) {
//     //     this.ensureIndex(index)
//     //     const value = this.buffer[index]
//     //     if (Array.isArray(value)) {
//     //         return this.buffer[index]
//     //     }
//     //     throw new Error('Wrong data type found, value=' + value)
//     // }

//     // public float32Array(index: int) {
//     //     this.ensureIndex(index)
//     //     const value = this.buffer[index]
//     //     if (value instanceof Float32Array) {
//     //         return this.buffer[index]
//     //     }
//     //     throw new Error('Wrong data type found, value=' + value)
//     // }

//     // private ensureIndex(index: int) {
//     //     if (index < 0 || index > this.cursor) {
//     //         throw new Error('Index out of bounds')
//     //     }
//     // }
// }
