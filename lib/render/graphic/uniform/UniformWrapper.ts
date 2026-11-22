
import type { ShaderWrapper } from "../shader/ShaderWrapper";
import { Arrays } from '../../../util/Arrays';

export const enum UniformDataType {
    VectorF = 0, VectorI = 1,
    Matrix = 2,
    Float = 3, Int = 4
}

export type EqualsFunc<T extends any = any> = (a: T, b: T) => boolean;

export const DefaultEqualsFunc: EqualsFunc<any> = (a, b) => a === b;

export const ArrayEqualsFunc: EqualsFunc<any> = (a, b) => Arrays.equals(a, b);

export class UniformValue {

    private _value: any
    public changed: boolean = true;

    constructor(value: any, public equals: EqualsFunc = DefaultEqualsFunc) {
        this._value = value
    }

    public set value(v: any) {
        this.changed = !this.equals(this._value, v)
        this._value = v
    }

    public get value() {
        return this._value
    }

    public same(v: UniformValue) {
        return this.equals(this._value, v._value)
    }

    public clone() {
        const value = new UniformValue(this._value, this.equals)
        value.changed = this.changed;
        return value
    }
}

export abstract class UniformWrapper {

    protected values: UniformValue[] = [];

    constructor(protected shader: ShaderWrapper) {}

    public set(...v: any[]) {
        const values = this.values, len = values.length

        for (let i = 0; i < len; ++i) {
            values[i].value = v[i]
        }
    }

    public sameUniform(o: UniformWrapper): boolean {

        const thisVals = this.values, thisLen = thisVals.length,
            otherVals = o.values, otherLen = otherVals.length

        if (thisLen !== otherLen) return false

        let isEquals = true;

        for (let i = 0; i < thisLen; ++i) {
            isEquals = isEquals && thisVals[i].same(otherVals[i])
        }

        return isEquals
    }

    public abstract upload(): void;

    public abstract clone(): UniformWrapper;

}

export class EmptyUniformWrapper extends UniformWrapper {

    public set(..._values: any[]): void {}

    public sameUniform(_o: UniformWrapper): boolean { return false }

    public upload(): void { }

    public clone(): EmptyUniformWrapper {
        return new EmptyUniformWrapper(this.shader)
    }

}
