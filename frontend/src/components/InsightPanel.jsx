import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { SEGMENTS, formatNumber, median, segmentColor, segmentLabel } from '@/lib/motoData';

/** Pearson r trên các cặp (x, y) không null */
function pearson(pairs) {
  const n = pairs.length;
  if (n < 3) return null;
  const mx = pairs.reduce((s, p) => s + p[0], 0) / n;
  const my = pairs.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (const [x, y] of pairs) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

function Card({ title, caption, legend, children }) {
  return (
    <div className="bg-white border border-surface-border rounded-md p-5 flex flex-col">
      <h3 className="font-semibold text-primary">{title}</h3>
      {legend && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{legend}</div>}
      <div className="mt-4 h-64">{children}</div>
      <p className="mt-3 text-sm text-on-surface-variant leading-relaxed border-t border-surface-border pt-3">{caption}</p>
    </div>
  );
}

/** legend tự vẽ bằng HTML — <Legend> của recharts với payload tuỳ biến hay ra chấm đen vô nghĩa */
function SegmentLegend({ segments }) {
  return segments.map((s) => (
    <span key={s.value} className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant">
      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
      {s.label}
    </span>
  ));
}

const tooltipStyle = {
  contentStyle: { borderRadius: 8, border: '1px solid #E2DED5', fontSize: 13 },
  labelStyle: { fontWeight: 700, color: '#1C1B19' },
};

export default function InsightPanel({ rows }) {
  const { bySegment, scatter, r } = useMemo(() => {
    const bySeg = SEGMENTS.map((s) => {
      const inSeg = rows.filter((r0) => r0.segment === s.value);
      const prices = inSeg.map((r0) => r0.price_trieu).filter((v) => v !== null);
      return {
        segment: s.value,
        label: s.label,
        color: s.color,
        count: inSeg.length,
        medianPrice: median(prices),
      };
    }).filter((d) => d.count > 0);

    const pts = rows
      .filter((r0) => r0.torque_nm !== null && r0.price_trieu !== null)
      .map((r0) => ({
        x: r0.torque_nm,
        y: r0.price_trieu,
        name: `${r0.brand_label} ${r0.model_name}`,
        segment: r0.segment,
      }));

    return { bySegment: bySeg, scatter: pts, r: pearson(pts.map((p) => [p.x, p.y])) };
  }, [rows]);

  const topSeg = [...bySegment].filter((d) => d.medianPrice !== null).sort((a, b) => b.medianPrice - a.medianPrice);
  const biggest = [...bySegment].sort((a, b) => b.count - a.count)[0];

  if (rows.length === 0) {
    return (
      <div className="bg-white border border-surface-border rounded-md p-10 text-center text-on-surface-variant">
        Không có dữ liệu để vẽ biểu đồ — hãy nới bộ lọc.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <Card
        title="Giá trung vị theo phân khúc"
        caption={
          topSeg.length >= 2
            ? `Trung vị cao nhất: ${topSeg[0].label} (${formatNumber(topSeg[0].medianPrice, 0)} triệu); thấp nhất: ${
                topSeg[topSeg.length - 1].label
              } (${formatNumber(topSeg[topSeg.length - 1].medianPrice, 0)} triệu). Giá trong cùng một phân khúc chênh nhau rất nhiều, nên thứ tự này chỉ mang tính mô tả.`
            : 'Cần ít nhất 2 phân khúc có giá để so sánh.'
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={topSeg} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2DED5" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} height={30} />
            <YAxis tick={{ fontSize: 11 }} width={45} />
            <Tooltip
              {...tooltipStyle}
              formatter={(v) => [`${formatNumber(v, 0)} triệu`, 'Giá trung vị']}
              cursor={{ fill: '#F3F1EC' }}
            />
            <Bar dataKey="medianPrice" radius={[4, 4, 0, 0]}>
              {topSeg.map((d) => (
                <Cell key={d.segment} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      <Card
        title="Số xe theo phân khúc"
        caption={
          biggest
            ? `${biggest.label} có nhiều mẫu nhất: ${biggest.count} trong ${rows.length} xe đang xem.`
            : ''
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bySegment} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2DED5" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} height={30} />
            <YAxis tick={{ fontSize: 11 }} width={45} allowDecimals={false} />
            <Tooltip {...tooltipStyle} formatter={(v) => [`${v} xe`, 'Số lượng']} cursor={{ fill: '#F3F1EC' }} />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {bySegment.map((d) => (
                <Cell key={d.segment} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      <div className="lg:col-span-2">
        <Card
          title="Giá theo mô-men xoắn"
          legend={<SegmentLegend segments={SEGMENTS.filter((s) => scatter.some((p) => p.segment === s.value))} />}
          caption={
            r === null
              ? 'Chưa đủ dữ liệu để tính tương quan.'
              : `Hệ số tương quan Pearson r = ${r >= 0 ? '+' : ''}${r.toFixed(2)} trên ${scatter.length} xe đang xem. Trên toàn bộ dữ liệu, mô-men xoắn là thông số liên hệ chặt nhất với giá (Spearman ρ ≈ 0,94). Trục giá dùng thang log vì một số xe có giá tới 2.700 triệu.`
          }
        >
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 5, right: 15, bottom: 5, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2DED5" />
              <XAxis
                type="number"
                dataKey="x"
                name="Mô-men"
                unit=" Nm"
                tick={{ fontSize: 11 }}
                domain={['dataMin - 10', 'dataMax + 10']}
              />
              <YAxis
                type="number"
                dataKey="y"
                name="Giá"
                scale="log"
                domain={['dataMin', 'dataMax']}
                ticks={[100, 200, 400, 700, 1200, 2800]}
                tickFormatter={(v) => formatNumber(v, 0)}
                tick={{ fontSize: 11 }}
                width={50}
              />
              <ZAxis range={[45, 45]} />
              <Tooltip
                {...tooltipStyle}
                cursor={{ strokeDasharray: '3 3' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload;
                  return (
                    <div className="bg-white border border-surface-border rounded-lg px-3 py-2 text-xs">
                      <p className="font-semibold text-primary">{p.name}</p>
                      <p className="text-on-surface-variant">{segmentLabel(p.segment)}</p>
                      <p className="mt-1 text-primary">
                        {formatNumber(p.x)} Nm · {formatNumber(p.y, 0)} triệu
                      </p>
                    </div>
                  );
                }}
              />
              <Scatter data={scatter} fillOpacity={0.85}>
                {scatter.map((p, i) => (
                  <Cell key={i} fill={segmentColor(p.segment)} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
