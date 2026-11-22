import { Blend } from "../Blend";
import { Shaders } from "../graphic/shader/Shaders";
import { DrawCommand, PrimitiveType } from "./Command";

export class CommandCache  {
    private static pool: DrawCommand[] = []
    private static cursor = 0;

    public static reset() { this.cursor = 0 }

    public static obtains(): DrawCommand {

        if (this.cursor < this.pool.length) {
            return this.pool[this.cursor++]
        } else {
            const cmd = new DrawCommand(
                Shaders.Default, null, /* Buffers.SingleQuad, */ Blend.Normal,
                PrimitiveType.Quad, 0, 0, Shaders.Default.uniform.clone() /* uniform placeholder */
            );
            this.pool.push(cmd)
            this.cursor++
            return cmd;
        }
    }
}
