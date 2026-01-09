import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Point, StrokeOption } from '../types';
import { getDistance, getStrokeOutlinePoints, drawSmoothCurve } from '../utils/geometry';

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

  const renderCurrentStroke = useCallback(() => {
    const canvas = tempCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    const rawPoints = [...pointsRef.current];
    if (rawPoints.length < 2) return;

    // Apply tapering to pressure at both ends to ensure natural rounding
    const points = rawPoints.map((p, i) => {
        let taperedPressure = p.pressure || 0.5;
        const taperDist = 5; // taper over 5 points
        if (i < taperDist) taperedPressure *= (i / taperDist);
        if (i > rawPoints.length - taperDist) taperedPressure *= ((rawPoints.length - 1 - i) / taperDist);
        return { ...p, pressure: taperedPressure };
    });

    const { left, right } = getStrokeOutlinePoints(points, options.minWidth, options.maxWidth);
    if (left.length < 2) return;

    ctx.beginPath();
    ctx.fillStyle = options.color;

    // Start of the stroke
    const startP = points[0];
    const nextP = points[1];
    const startDx = startP.x - nextP.x;
    const startDy = startP.y - nextP.y;
    const startDist = Math.sqrt(startDx * startDx + startDy * startDy);
    
    // Project a point backwards to create a rounded "lead-in"
    const startProj = {
        x: startP.x + (startDx / (startDist || 1)) * 2,
        y: startP.y + (startDy / (startDist || 1)) * 2
    };

    ctx.moveTo(startProj.x, startProj.y);
    
    // Curve into the left boundary
    ctx.quadraticCurveTo(left[0].x, left[0].y, (left[0].x + left[1].x) / 2, (left[0].y + left[1].y) / 2);
    drawSmoothCurve(ctx, left.slice(1));

    // End of the stroke
    const endP = points[points.length - 1];
    const prevP = points[points.length - 2];
    const endDx = endP.x - prevP.x;
    const endDy = endP.y - prevP.y;
    const endDist = Math.sqrt(endDx * endDx + endDy * endDy);
    
    // Project a point forwards to create a rounded "lead-out"
    const endProj = {
        x: endP.x + (endDx / (endDist || 1)) * 2,
        y: endP.y + (endDy / (endDist || 1)) * 2
    };

    ctx.lineTo(endProj.x, endProj.y);

    // Curve back into the right boundary
    const revRight = [...right].reverse();
    ctx.quadraticCurveTo(revRight[0].x, revRight[0].y, (revRight[0].x + revRight[1].x) / 2, (revRight[0].y + revRight[1].y) / 2);
    drawSmoothCurve(ctx, revRight.slice(1));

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
    pt.pressure = 0.1;
    pointsRef.current = [pt];
  };

  const handleMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDrawing) return;
    const newPt = getPointFromEvent(e);
    const lastPt = pointsRef.current[pointsRef.current.length - 1];
    const dist = getDistance(lastPt, newPt);
    if (dist < 1.5) return;

    const velocity = dist / (newPt.time - lastPt.time || 1);
    const maxVelocity = 4.0;
    const normalizedVelocity = Math.min(velocity, maxVelocity) / maxVelocity;
    const targetPressure = 1 - normalizedVelocity;
    const alpha = 0.15;
    newPt.pressure = ((lastPt.pressure || 0.5) * (1 - alpha)) + (targetPressure * alpha);
    
    pointsRef.current.push(newPt);
    renderCurrentStroke();
  }, [isDrawing, renderCurrentStroke]);

  const handleEnd = useCallback(() => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const mainCtx = canvasRef.current?.getContext('2d');
    const tempCanvas = tempCanvasRef.current;
    if (mainCtx && tempCanvas) {
        const dpr = window.devicePixelRatio || 1;
        mainCtx.drawImage(tempCanvas, 0, 0, tempCanvas.width / dpr, tempCanvas.height / dpr);
        const tempCtx = tempCanvas.getContext('2d');
        if (tempCtx) tempCtx.clearRect(0, 0, tempCanvas.width / dpr, tempCanvas.height / dpr);
    }
    pointsRef.current = [];
  }, [isDrawing]);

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
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-stone-200 pointer-events-none text-3xl font-bold italic opacity-30 select-none uppercase tracking-widest">
              InkFlow
          </div>
      )}
    </div>
  );
};