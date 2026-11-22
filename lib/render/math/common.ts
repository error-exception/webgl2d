// Configuration Constants
export const EPSILON = 0.000001;

/**
 * 把数值夹到 [min, max] 区间。
 *
 * `base/Color` 的 `lumTo` 原本直接从 `@/shared/utils.ts` 引入 clamp，导致 math 层
 * 反向依赖应用层；这里提供本地实现，让 `math/` 只依赖 `memory/`。
 */
export function clamp(value: number, min: number, max: number) {
    return value < min ? min : value > max ? max : value;
}

/**
 * Symmetric round
 * see https://www.npmjs.com/package/round-half-up-symmetric#user-content-detailed-background
 *
 * @param {Number} a value to round
 */
export function round(a: number) {
    if (a >= 0)
        return Math.round(a);

    return (a % 0.5 === 0) ? Math.floor(a) : Math.round(a);
}

const degree = Math.PI / 180;

const radian = 180 / Math.PI;

/**
 * Convert Degree To Radian
 *
 * @param {Number} a Angle in Degrees
 */
export function toRadian(a: number) {
    return a * degree;
}

/**
 * Convert Radian To Degree
 *
 * @param {Number} a Angle in Radians
 */
export function toDegree(a: number) {
    return a * radian;
}

/**
 * Tests whether or not the arguments have approximately the same value, within an absolute
 * or relative tolerance of glMatrix.EPSILON (an absolute tolerance is used for values less
 * than or equal to 1.0, and a relative tolerance is used for larger values)
 *
 * @param {Number} a The first number to test.
 * @param {Number} b The second number to test.
 * @returns {Boolean} True if the numbers are approximately equal, false otherwise.
 */
export function equals(a: number, b: number) {
    return Math.abs(a - b) <= EPSILON * Math.max(1.0, Math.abs(a), Math.abs(b));
}