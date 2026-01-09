import { Point, Vector } from '../types';

export const getDistance = (p1: Point | Vector, p2: Point | Vector): number => {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
};

export const subtract = (p1: Point | Vector, p2: Point | Vector): Vector => {
  return { x: p1.x - p2.x, y: p1.y - p2.y };
};

export const add = (p1: Point | Vector, p2: Point | Vector): Vector => {
  return { x: p1.x + p2.x, y: p1.y + p2.y };
};

export const normalize = (v: Vector): Vector => {
  const len = Math.sqrt(v.x * v.x + v.y * v.y);
  if (len === 0) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
};

export const perpendicular = (v: Vector): Vector => {
  return { x: -v.y, y: v.x }; // 90 degrees rotation
};

export const multiply = (v: Vector, scalar: number): Vector => {
  return { x: v.x * scalar, y: v.y * scalar };
};

/**
 * Calculates a smooth spline through points.
 */
export const getStrokeOutlinePoints = (points: Point[], minWidth: number, maxWidth: number): { left: Vector[], right: Vector[] } => {
  if (points.length < 2) return { left: [], right: [] };

  const leftPoints: Vector[] = [];
  const rightPoints: Vector[] = [];

  for (let i = 0; i < points.length; i++) {
    const curr = points[i];
    
    let dir: Vector = { x: 0, y: 0 };
    if (i === 0) {
      dir = normalize(subtract(points[i + 1], curr));
    } else if (i === points.length - 1) {
      dir = normalize(subtract(curr, points[i - 1]));
    } else {
      const v1 = normalize(subtract(curr, points[i - 1]));
      const v2 = normalize(subtract(points[i + 1], curr));
      dir = normalize(add(v1, v2));
    }

    const normal = perpendicular(dir);
    const pressure = curr.pressure ?? 0.5; 
    const width = minWidth + (maxWidth - minWidth) * pressure;
    const halfWidth = width / 2;

    leftPoints.push(add(curr, multiply(normal, halfWidth)));
    rightPoints.push(subtract(curr, multiply(normal, halfWidth)));
  }

  return { left: leftPoints, right: rightPoints };
};

/**
 * Draws a smooth bezier curve connecting a series of points.
 */
export const drawSmoothCurve = (ctx: CanvasRenderingContext2D, points: Vector[], move: boolean = false) => {
  if (points.length === 0) return;
  
  if (move) {
      ctx.moveTo(points[0].x, points[0].y);
  }

  if (points.length < 3) {
    for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
    }
    return;
  }
  
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    ctx.quadraticCurveTo(p0.x, p0.y, mid.x, mid.y);
  }
  
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
};
