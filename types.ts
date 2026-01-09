export interface Point {
  x: number;
  y: number;
  pressure?: number; // Calculated from speed
  time: number;
}

export interface Vector {
  x: number;
  y: number;
}

export interface StrokeOption {
  color: string;
  minWidth: number;
  maxWidth: number;
  smoothing: number; // 0 to 1
}

export interface Stroke {
  points: Point[];
  options: StrokeOption;
}