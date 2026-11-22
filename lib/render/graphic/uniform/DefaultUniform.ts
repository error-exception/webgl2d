
import { Arrays } from "../../../util/Arrays";
import { color } from "../../Color";
import { UNI_COLOR, UNI_ORTH, UNI_SAMPLER } from "../shader/ShaderConstant";
import { ArrayEqualsFunc, UniformValue, UniformWrapper } from "./UniformWrapper";

export class DefaultUniform extends UniformWrapper {


    protected values: UniformValue[] = [
        new UniformValue(Arrays.EmptyFloat32Array, ArrayEqualsFunc),
        new UniformValue(color.White, ArrayEqualsFunc),
        new UniformValue(0)
    ];

    public upload(): void {
        const shader = this.shader.shader,
            orth = this.values[0],
            color = this.values[1],
            sampler = this.values[2]

        shader.setUniformMatrix4fv(UNI_ORTH, orth.value)
        shader.setUniform4fv(UNI_COLOR, color.value)
        shader.setUniform1i(UNI_SAMPLER, sampler.value)
    }

    public clone() {
        const uniform = new DefaultUniform(this.shader)

        uniform.values[0] = this.values[0].clone()
        uniform.values[1] = this.values[1].clone()
        uniform.values[2] = this.values[2].clone()

        return uniform
    }
}
