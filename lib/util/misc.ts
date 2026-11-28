export function isUndef(v: any | undefined): v is undefined {
    return typeof v === 'undefined'
}

export function almostEquals(a: number, b: number) {
    return Math.abs(a - b) <= 1e-5
}

export const hasFlag = (source: number, flag: number): boolean => (source & flag) === flag

export function currentMilliseconds() {
    return Date.now()
}
