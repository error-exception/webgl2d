import { DisposableScheduler } from "../../RenderScheduler";
import { WebGLRenderer } from "../../WebGLRenderer";
import { Texture, type TextureSource } from "../core/Texture";
import { TextureAtlas } from './TextureAtlas';
import { TextureGroup } from "./TextureGroup";
import { type Disposable } from '../core/Disposable';


export type TextureAtlasKey =
    "Icons-Atlas"             |
    "Ascii-Normal-Text-Atlas" |
    "Ascii-Bold-Text-Atlas"   |
    "Ascii-Italic-Text-Atlas" |
    "Ascii-Light-Text-Atlas"

export class TextureStore {

    private static map = new Map<string, Texture | TextureAtlas>()
    private static gl: WebGL2RenderingContext
    private static anonymousTextures = new Set<Texture | TextureAtlas>()

    public static init(renderer: WebGLRenderer) {
        this.gl = renderer.gl
    }

    public static createTexture(name: string, source: TextureSource) {
        const texture = this.create(source)
        this.map.set(name, texture)
        return texture
    }

    public static addTexture(name: string, texture: Texture) {
        this.map.set(name, texture)
    }

    public static getTexture(name: string): Texture {
        return this.map.get(name) as Texture
    }

    public static getAtlas(name: string): TextureAtlas {
        return this.map.get(name) as TextureAtlas
    }

    public static create(image?: TextureSource) {
        const texture = new Texture(this.gl, image)
        this.anonymousTextures.add(texture)
        return texture
    }

    public static scheduleDispose(texture: Texture) {
        if (this.anonymousTextures.has(texture)) {
            this.anonymousTextures.delete(texture)
        }
        DisposableScheduler.schedule(texture)
    }

    public static addTextureAtlas(name: string, atlasText: string, image: TextureSource) {

        const atlas = TextureAtlas.create(atlasText, image)

        if (!atlas) throw new Error(`add texture atlas failed, name=${name}`)

        this.map.set(name, atlas)
    }

    public static createGroup() {
        return new TextureGroup()
    }

    public static disposeGroup(group: TextureGroup) {
        DisposableScheduler.schedule(group)
    }

    public static dispose() {
        const disposeFn = (v: Disposable) => v.dispose()
        this.map.forEach(disposeFn)
        this.anonymousTextures.forEach(disposeFn)
        this.map.clear()
        this.anonymousTextures.clear()
    }

}
