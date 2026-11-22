
import { Arrays } from "../../../util/Arrays";
import { UNI_ORTH, UNI_SAMPLER } from "../shader/ShaderConstant";
import { ArrayEqualsFunc, UniformValue, UniformWrapper } from "./UniformWrapper";

export class AlphaTextureUniform extends UniformWrapper {


    protected values: UniformValue[] = [
        new UniformValue(Arrays.EmptyFloat32Array, ArrayEqualsFunc),
        new UniformValue(0)
    ];

    public upload(): void {
        const shader = this.shader.shader,
            orth = this.values[0],
            sampler = this.values[1]

        shader.setUniformMatrix4fv(UNI_ORTH, orth.value)
        shader.setUniform1i(UNI_SAMPLER, sampler.value)
    }

    public clone() {
        const uniform = new AlphaTextureUniform(this.shader)

        uniform.values[0] = this.values[0].clone()
        uniform.values[1] = this.values[1].clone()

        return uniform
    }
}
