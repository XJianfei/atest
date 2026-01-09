import React from 'react';
import { Copy, Check } from 'lucide-react';

const KOTLIN_CODE = `import android.graphics.Path
import kotlin.math.sqrt

data class StrokePoint(val x: Float, val y: Float, val pressure: Float)

class InkPathGenerator {
    
    /**
     * Generates a stroke path with "Nib-like" rounded caps using Quadratic Bezier curves.
     */
    fun generateStrokePath(points: List<StrokePoint>, minWidth: Float, maxWidth: Float): Path {
        val path = Path()
        if (points.size < 2) return path

        // Taper Start only (Linear ease-in from 50%)
        val processedPoints = points.mapIndexed { i, p ->
            var tp = p.pressure
            val startTaper = 12
            if (i < startTaper) {
                val t = i.toFloat() / startTaper
                tp *= (0.5f + 0.5f * t)
            }
            p.copy(pressure = tp)
        }

        val leftPoints = mutableListOf<Pair<Float, Float>>()
        val rightPoints = mutableListOf<Pair<Float, Float>>()

        // --- Calculate Outline Points ---
        for (i in processedPoints.indices) {
            val curr = processedPoints[i]
            val dirX: Float; val dirY: Float

            // Calculate Tangent
            if (i == 0) {
                val next = processedPoints[i + 1]; val dx = next.x - curr.x; val dy = next.y - curr.y
                val len = sqrt(dx * dx + dy * dy); dirX = dx / len; dirY = dy / len
            } else if (i == processedPoints.size - 1) {
                val prev = processedPoints[i - 1]; val dx = curr.x - prev.x; val dy = curr.y - prev.y
                val len = sqrt(dx * dx + dy * dy); dirX = dx / len; dirY = dy / len
            } else {
                val p = processedPoints[i - 1]; val n = processedPoints[i + 1]
                val v1x = curr.x - p.x; val v1y = curr.y - p.y; val l1 = sqrt(v1x * v1x + v1y * v1y)
                val v2x = n.x - curr.x; val v2y = n.y - curr.y; val l2 = sqrt(v2x * v2x + v2y * v2y)
                val tx = (v1x/l1) + (v2x/l2); val ty = (v1y/l1) + (v2y/l2); val tl = sqrt(tx*tx + ty*ty)
                dirX = tx / tl; dirY = ty / tl
            }

            val normX = -dirY; val normY = dirX
            val width = minWidth + (maxWidth - minWidth) * curr.pressure
            val hw = width / 2f
            
            leftPoints.add(Pair(curr.x + normX * hw, curr.y + normY * hw))
            rightPoints.add(Pair(curr.x - normX * hw, curr.y - normY * hw))
        }

        // --- Helper to get Tip Control Point ---
        fun getTipPoint(curr: StrokePoint, other: StrokePoint, w: Float): Pair<Float, Float> {
            val dx = curr.x - other.x
            val dy = curr.y - other.y
            val len = sqrt(dx*dx + dy*dy)
            val nx = dx / len; val ny = dy / len
            // 1.2 factor for slight elongation (Nib shape)
            val tipLen = (w / 2f) * 1.2f 
            return Pair(curr.x + nx * tipLen, curr.y + ny * tipLen)
        }

        // --- Start Cap ---
        val p0 = processedPoints[0]
        val p1 = processedPoints[1]
        val w0 = minWidth + (maxWidth - minWidth) * p0.pressure
        val startTip = getTipPoint(p0, p1, w0)
        
        path.moveTo(rightPoints[0].first, rightPoints[0].second)
        // Curve from Right -> Tip -> Left
        path.quadTo(startTip.first, startTip.second, leftPoints[0].first, leftPoints[0].second)

        // --- Body Forward ---
        drawSmoothCurve(path, leftPoints, false)

        // --- End Cap ---
        val pLast = processedPoints.last()
        val pPrev = processedPoints[processedPoints.size - 2]
        val wLast = minWidth + (maxWidth - minWidth) * pLast.pressure
        val endTip = getTipPoint(pLast, pPrev, wLast)
        
        // Curve from Left -> Tip -> Right
        path.quadTo(endTip.first, endTip.second, rightPoints.last().first, rightPoints.last().second)

        // --- Body Backward ---
        drawSmoothCurve(path, rightPoints.asReversed(), false)

        path.close()
        return path
    }

    private fun drawSmoothCurve(path: Path, points: List<Pair<Float, Float>>, isStart: Boolean) {
        if (points.isEmpty()) return
        if (isStart) path.moveTo(points[0].first, points[0].second)
        if (points.size < 3) {
            for (i in 1 until points.size) path.lineTo(points[i].first, points[i].second)
            return
        }
        for (i in 0 until points.size - 1) {
            val p0 = points[i]; val p1 = points[i + 1]
            val midX = (p0.first + p1.first) / 2f
            val midY = (p0.second + p1.second) / 2f
            path.quadTo(p0.first, p0.second, midX, midY)
        }
        path.lineTo(points.last().first, points.last().second)
    }
}`;

export const CodeView: React.FC = () => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(KOTLIN_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-stone-900 overflow-hidden pt-24 px-6 pb-6">
      <div className="max-w-4xl mx-auto w-full flex flex-col h-full">
        <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-stone-100 font-mono tracking-tight">Android Path Engine.kt</h2>
            <button 
                onClick={handleCopy}
                className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-lg transition-all border border-stone-700 text-sm"
            >
                {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
        </div>
        <div className="flex-1 bg-stone-950 rounded-2xl border border-stone-800 p-6 overflow-y-auto custom-scrollbar">
          <pre className="text-blue-400 font-mono text-sm leading-relaxed">
            <code className="whitespace-pre">{KOTLIN_CODE}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};