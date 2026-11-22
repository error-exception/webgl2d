
import { Arrays } from "../../../util/Arrays";
import { UNI_ALPHA, UNI_ORTH } from "../shader/ShaderConstant";
import { ArrayEqualsFunc, UniformValue, UniformWrapper } from "./UniformWrapper";

export class SimpleUniform extends UniformWrapper {


    protected values: UniformValue[] = [
        new UniformValue(Arrays.EmptyFloat32Array, ArrayEqualsFunc),
        new UniformValue(1)
    ];

    public upload(): void {
        const shader = this.shader.shader,
            orth = this.values[0],
            alpha = this.values[1]

        shader.setUniformMatrix4fv(UNI_ORTH, orth.value)
        shader.setUniform1f(UNI_ALPHA, alpha.value)
    }

    public clone() {
        const uniform = new SimpleUniform(this.shader)

        uniform.values[0] = this.values[0].clone()
        uniform.values[1] = this.values[1].clone()

        return uniform
    }
}
