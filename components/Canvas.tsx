import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Point, StrokeOption } from '../types';
import { getDistance, getStrokeOutlinePoints, drawSmoothCurve, normalize, subtract, add, multiply } from '../utils/geometry';

interface CanvasProps {
  options: StrokeOption;
  triggerClear: number;
  triggerUndo: number;
  triggerDownload: number;
}

export const Canvas: React.FC<CanvasProps> = ({ 
    options, 
    triggerClear, 
    triggerUndo,
    triggerDownload
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tempCanvasRef = useRef<HTMLCanvasElement>(null);
  
  const [isDrawing, setIsDrawing] = useState(false);
  const pointsRef = useRef<Point[]>([]);
  const historyRef = useRef<ImageData[]>([]);

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current && canvasRef.current && tempCanvasRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        [canvasRef.current, tempCanvasRef.current].forEach(canvas => {
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            const ctx = canvas.getContext('2d');
            if (ctx) ctx.scale(dpr, dpr);
        });
        historyRef.current = [];
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const saveState = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        if (historyRef.current.length > 20) historyRef.current.shift();
        historyRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    }
  }, []);

  useEffect(() => {
    if (triggerClear > 0) {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
            saveState();
            ctx.clearRect(0, 0, canvas.width / (window.devicePixelRatio || 1), canvas.height / (window.devicePixelRatio || 1));
        }
    }
  }, [triggerClear, saveState]);

  useEffect(() => {
      if (triggerUndo > 0) {
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (canvas && ctx && historyRef.current.length > 0) {
              const lastState = historyRef.current.pop();
              if (lastState) ctx.putImageData(lastState, 0, 0);
          }
      }
  }, [triggerUndo]);

  useEffect(() => {
      if (triggerDownload > 0 && canvasRef.current) {
          const link = document.createElement('a');
          link.download = `inkflow-${Date.now()}.png`;
          const tempC = document.createElement('canvas');
          tempC.width = canvasRef.current.width;
          tempC.height = canvasRef.current.height;
          const tempCtx = tempC.getContext('2d');
          if (tempCtx) {
              tempCtx.fillStyle = '#ffffff';
              tempCtx.fillRect(0, 0, tempC.width, tempC.height);
              tempCtx.drawImage(canvasRef.current, 0, 0);
              link.href = tempC.toDataURL('image/png');
              link.click();
          }
      }
  }, [triggerDownload]);

  const renderCurrentStroke = useCallback((finalize: boolean = false) => {
    const canvas = tempCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    const rawPoints = [...pointsRef.current];
    if (rawPoints.length < 2) return;

    // Apply tapering logic
    const points = rawPoints.map((p, i) => {
        let taperedPressure = p.pressure || 0.5;
        
        // 1. Start Taper (Always active)
        const startTaperDist = 12; 
        if (i < startTaperDist) {
            const t = i / startTaperDist;
            taperedPressure *= (0.5 + 0.5 * t); 
        }

        // 2. End Taper (Applied only on lift/finalize)
        if (finalize) {
            const endTaperDist = 8;
            if (i > rawPoints.length - endTaperDist) {
                const distToEnd = rawPoints.length - 1 - i;
                const t = distToEnd / endTaperDist; 
                // Increased floor to 70% to prevent it being too thin
                const floor = 0.7;
                taperedPressure *= (floor + (1 - floor) * t); 
            }
        }

        return { ...p, pressure: taperedPressure };
    });

    const { left, right } = getStrokeOutlinePoints(points, options.minWidth, options.maxWidth);
    if (left.length < 2) return;

    ctx.beginPath();
    ctx.fillStyle = options.color;

    const getTipPoint = (curr: Point, next: Point, width: number) => {
        const dir = normalize(subtract(curr, next)); 
        const radius = width / 2;
        const tipVector = multiply(dir, radius * 1.1); 
        return add(curr, tipVector);
    };

    // --- Start Cap ---
    const p0 = points[0];
    const p1 = points[1];
    const width0 = options.minWidth + (options.maxWidth - options.minWidth) * (p0.pressure || 0.5);
    const startTip = getTipPoint(p0, p1, width0);
    
    ctx.moveTo(right[0].x, right[0].y);
    ctx.quadraticCurveTo(startTip.x, startTip.y, left[0].x, left[0].y);

    // --- Body (Forward) ---
    drawSmoothCurve(ctx, left);

    // --- End Cap ---
    const lastIdx = points.length - 1;
    const pLast = points[lastIdx];
    const pPrev = points[lastIdx - 1];
    const widthLast = options.minWidth + (options.maxWidth - options.minWidth) * (pLast.pressure || 0.5);
    const endTip = getTipPoint(pLast, pPrev, widthLast);

    ctx.quadraticCurveTo(endTip.x, endTip.y, right[lastIdx].x, right[lastIdx].y);

    // --- Body (Return) ---
    drawSmoothCurve(ctx, [...right].reverse());

    ctx.closePath();
    ctx.fill();
  }, [options]);

  const getPointFromEvent = (e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent): Point => {
    let clientX, clientY;
    if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = (e as MouseEvent).clientX;
        clientY = (e as MouseEvent).clientY;
    }
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top, time: Date.now() };
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsDrawing(true);
    saveState();
    const pt = getPointFromEvent(e);
    pt.pressure = 0.4; 
    pointsRef.current = [pt];
  };

  const handleMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDrawing) return;
    const newPt = getPointFromEvent(e);
    const lastPt = pointsRef.current[pointsRef.current.length - 1];
    const dist = getDistance(lastPt, newPt);
    
    if (dist < 1) return;

    const velocity = dist / (newPt.time - lastPt.time || 1);
    const maxVelocity = 4.0;
    const normalizedVelocity = Math.min(velocity, maxVelocity) / maxVelocity;
    
    const targetPressure = 1 - normalizedVelocity;
    const alpha = 0.15; 
    newPt.pressure = ((lastPt.pressure || 0.5) * (1 - alpha)) + (targetPressure * alpha);
    
    pointsRef.current.push(newPt);
    renderCurrentStroke(false);
  }, [isDrawing, renderCurrentStroke]);

  const handleEnd = useCallback(() => {
    if (!isDrawing) return;
    setIsDrawing(false);
    
    // Apply final end taper immediately on lift
    renderCurrentStroke(true);

    const mainCtx = canvasRef.current?.getContext('2d');
    const tempCanvas = tempCanvasRef.current;
    if (mainCtx && tempCanvas) {
        const dpr = window.devicePixelRatio || 1;
        mainCtx.drawImage(tempCanvas, 0, 0, tempCanvas.width / dpr, tempCanvas.height / dpr);
        const tempCtx = tempCanvas.getContext('2d');
        if (tempCtx) tempCtx.clearRect(0, 0, tempCanvas.width / dpr, tempCanvas.height / dpr);
    }
    pointsRef.current = [];
  }, [isDrawing, renderCurrentStroke]);

  useEffect(() => {
      if (isDrawing) {
          window.addEventListener('mousemove', handleMove);
          window.addEventListener('mouseup', handleEnd);
          window.addEventListener('touchmove', handleMove, { passive: false });
          window.addEventListener('touchend', handleEnd);
      }
      return () => {
          window.removeEventListener('mousemove', handleMove);
          window.removeEventListener('mouseup', handleEnd);
          window.removeEventListener('touchmove', handleMove);
          window.removeEventListener('touchend', handleEnd);
      };
  }, [isDrawing, handleMove, handleEnd]);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full cursor-crosshair touch-none" onMouseDown={handleStart} onTouchStart={handleStart}>
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />
      <canvas ref={tempCanvasRef} className="absolute inset-0 pointer-events-none" />
      {historyRef.current.length === 0 && !isDrawing && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-stone-300 pointer-events-none text-2xl font-light italic opacity-40 select-none tracking-widest font-serif">
              Write beautifully...
          </div>
      )}
    </div>
  );
};