import { matrix3 } from './graphic/matrix/mat3';
import { vector2 } from "./graphic/matrix/vec2";
import { quad } from "./graphic/shape/Quad";
import { rect } from './graphic/shape/Rectangle';
import { triangle } from './graphic/shape/Triangle';

/**
 * temp vector2, you must set it before use it.
 */
export const tempVector2 = vector2.create();

/**
 * temp matrix3, you must set it before use it.
 */
export const tempMatrix3 = matrix3.create();

/**
 * temp quad, you must set it before use it.
 */
export const tempQuad = quad.create();

/**
 * temp rectangle, you must set it before use it.
 */
export const tempRectangle = rect.create();

/**
 * temp triangle, you must set it before use it.
 */
export const tempTriangle = triangle.create();
