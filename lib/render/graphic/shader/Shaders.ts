import { DefaultShaderWrapper } from "./DefaultShaderWrapper";
import { SimpleShaderWrapper } from "./SimpleShaderWrapper";
import { AlphaTextureShaderWrapper } from "./AlphaTextureShaderWrapper";
import type { WebGLRenderer } from "../../WebGLRenderer";
import { MaskShaderWrapper } from "./MaskShaderWrapper";

export class Shaders {

    public static Default: DefaultShaderWrapper
    public static Simple: SimpleShaderWrapper
    public static AlphaTexture: AlphaTextureShaderWrapper
    public static Mask: MaskShaderWrapper

    public static init(renderer: WebGLRenderer) {
        this.Default = new DefaultShaderWrapper(renderer)
        this.Simple = new SimpleShaderWrapper(renderer)
        this.AlphaTexture = new AlphaTextureShaderWrapper(renderer)
        this.Mask = new MaskShaderWrapper(renderer)
    }

    public static dispose() {
        this.Default.dispose()
        this.Simple.dispose()
        this.AlphaTexture.dispose()
        this.Mask.dispose()
    }

}