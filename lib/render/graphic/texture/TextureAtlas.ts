
import type { float, Nullable } from "../../../type";
import type { Disposable } from "../core/Disposable";
import { Texture, type TextureSource } from "../core/Texture";
import { vector2 } from "../matrix/vec2";
import { TextureStore } from "./TextureStore";

export interface TextureRegionInfo {
    name: string
    x: float
    y: float
    width: float
    height: float
}

export type TextureAtlasInfo = TextureRegionInfo[]

export class TextureAtlas implements Disposable {

    public readonly texture: Texture
    private readonly textureRegionMap: Map<string, TextureRegion> = new Map()

    public static create(textureAtlasText: string, source: TextureSource) {

        const textureAtlasInfo = JSON.parse(textureAtlasText) as TextureAtlasInfo
        const atlas = new TextureAtlas(source)

        for (const info of textureAtlasInfo) {
            const region = TextureRegion.create(atlas, info)
            atlas.add(region)
        }

        return atlas
    }

    constructor(image: TextureSource) {
        this.texture = TextureStore.create(image)
    }

    public add(region: TextureRegion) {
        this.textureRegionMap.set(region.name, region)
    }

    /** 查找字符区域；不存在时返回 null，供"字形缺失就退化"的调用方使用。 */
    public find<T extends string = string>(name: T): Nullable<TextureRegion> {
        const region = this.textureRegionMap.get(name)

        return region ? region : null
    }

    public get<T extends string = string>(name: T): TextureRegion {
        const region = this.find(name)
        if (!region) throw new Error(`no regin found name=${name}`)
        return region
    }

    public dispose() {
        this.textureRegionMap.clear()
        this.texture.dispose()
    }

}

export class TextureRegion {

    public topLeft = vector2.create()
    public size = vector2.create()
    public bottomRight = vector2.create()
    public texTopLeft = vector2.create()
    public texBottomRight = vector2.create()

    constructor(public name: string, public parent: TextureAtlas) {}

    public get texture() { return this.parent.texture }

    public static create(atlas: TextureAtlas, info: TextureRegionInfo) {

        const { imageWidth, imageHeight } = atlas.texture
        const scale = vector2.fromValues(1 / imageWidth, 1 / imageHeight)

        const region = new TextureRegion(info.name, atlas)
        vector2.set(region.topLeft, info.x, info.y)
        vector2.set(region.size, info.width, info.height)

        vector2.add(region.bottomRight, region.topLeft, region.size)
        vector2.multiply(region.texTopLeft, region.topLeft, scale)
        vector2.multiply(region.texBottomRight, region.bottomRight, scale)

        return region

    }
}
