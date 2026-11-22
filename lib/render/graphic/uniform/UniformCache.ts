
import type { int } from "../../../type";
import { ShaderWrapper } from "../shader/ShaderWrapper";
import type { UniformWrapper } from "./UniformWrapper";

class UniformCacheList {

    public buffer: UniformWrapper[] = []
    private cursor: int = 0

    constructor(private shader: ShaderWrapper) {}

    public reset() { this.cursor = 0 }

    public obtains() {

        if (this.cursor < this.buffer.length) {
            return this.buffer[this.cursor++]
        } else {
            const uniform = this.shader.uniform.clone();
            this.buffer.push(uniform)
            this.cursor++
            return uniform;
        }
    }

}

export class UniformCache {

    private static uniformMap = new Map<ShaderWrapper, UniformCacheList>()

    public static obtains(shader: ShaderWrapper): UniformWrapper {
        let list = this.uniformMap.get(shader)
        if (!list) {
            list = new UniformCacheList(shader)
            this.uniformMap.set(shader, list)
        }
        return list.obtains()
    }

    public static reset() {
        const values = this.uniformMap.values();
        for (const value of values) {
            value.reset()
        }
    }

}
