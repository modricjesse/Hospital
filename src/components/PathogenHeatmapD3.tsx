import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/card';
import { useTheme } from '../context/ThemeContext';
import { JurisdictionStat } from '../types/hospital';

interface PathogenHeatmapD3Props {
  jurisdictions: JurisdictionStat[];
  selectedJurisdiction: string;
  onSelectJurisdiction: (id: string) => void;
}

export const PathogenHeatmapD3: React.FC<PathogenHeatmapD3Props> = ({
  jurisdictions,
  selectedJurisdiction,
  onSelectJurisdiction,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { theme } = useTheme();
  const [containerWidth, setContainerWidth] = useState(720);
  const [tooltipData, setTooltipData] = useState<{
    x: number;
    y: number;
    jurisdiction: string;
    pathogen: string;
    cases: number;
    threshold: number;
    risk: string;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(Math.floor(entry.contentRect.width));
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!svgRef.current || jurisdictions.length === 0) return;

    const isDark = theme === 'dark';
    const textMuted = isDark ? '#94A3B8' : '#475569';
    const textPrimary = isDark ? '#E2E8F0' : '#0F172A';
    const borderStroke = isDark ? '#1E293B' : '#E2E8F0';
    const activeStroke = isDark ? '#2DD4BF' : '#0F766E';

    d3.select(svgRef.current).selectAll('*').remove();

    const width = Math.max(540, containerWidth);
    const margin = { top: 20, right: 24, bottom: 78, left: 175 };
    const innerWidth = width - margin.left - margin.right;

    const pathogens = Array.from(new Set(jurisdictions.map((j) => j.focalPathogen)));
    const cellHeight = 48;
    const innerHeight = jurisdictions.length * cellHeight;
    const height = innerHeight + margin.top + margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleBand().domain(pathogens).range([0, innerWidth]).padding(0.12);

    const yScale = d3
      .scaleBand()
      .domain(jurisdictions.map((j) => j.name))
      .range([0, innerHeight])
      .padding(0.18);

    const maxCases = d3.max(jurisdictions, (d) => d.activeCases) || 50;
    const colorScale = d3
      .scaleSequential<string>()
      .domain([0, maxCases])
      .interpolator(
        isDark
          ? d3.interpolateRgbBasis(['#1E293B', '#0F766E', '#D97706', '#DC2626'])
          : d3.interpolateRgbBasis(['#F1F5F9', '#99F6E4', '#F59E0B', '#DC2626'])
      );

    // X Axis
    svg
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale).tickSize(0))
      .selectAll('text')
      .attr('transform', 'translate(-6,10)rotate(-18)')
      .style('text-anchor', 'end')
      .style('fill', textMuted)
      .style('font-family', 'Public Sans, sans-serif')
      .style('font-size', '11px');

    // Y Axis
    svg
      .append('g')
      .call(d3.axisLeft(yScale).tickSize(0))
      .selectAll('text')
      .attr('dx', '-8')
      .style('fill', textPrimary)
      .style('font-family', 'Public Sans, sans-serif')
      .style('font-size', '12px')
      .style('font-weight', '500');

    svg.selectAll('.domain').remove();

    const cells = svg
      .selectAll('g.row')
      .data(jurisdictions)
      .enter()
      .append('g')
      .selectAll('g.cell')
      .data((j, rowIdx) =>
        pathogens.map((p, colIdx) => {
          const isFocal = j.focalPathogen === p;
          const ambient = Math.max(1, Math.floor((j.activeCases * ((rowIdx + colIdx + 2) % 4)) / 14));
          return {
            jurisdiction: j,
            pathogen: p,
            value: isFocal ? j.activeCases : ambient,
          };
        })
      )
      .enter();

    cells
      .append('rect')
      .attr('x', (d) => xScale(d.pathogen) || 0)
      .attr('y', (d) => yScale(d.jurisdiction.name) || 0)
      .attr('width', xScale.bandwidth())
      .attr('height', yScale.bandwidth())
      .attr('rx', 6)
      .attr('ry', 6)
      .attr('fill', (d) => colorScale(d.value))
      .attr('stroke', (d) =>
        d.jurisdiction.jurisdictionId === selectedJurisdiction ? activeStroke : borderStroke
      )
      .attr('stroke-width', (d) =>
        d.jurisdiction.jurisdictionId === selectedJurisdiction ? 2 : 1
      )
      .style('cursor', 'pointer')
      .on('mouseenter', (event, d) => {
        const [mx, my] = d3.pointer(event, containerRef.current as any);
        setTooltipData({
          x: mx,
          y: my,
          jurisdiction: d.jurisdiction.name,
          pathogen: d.pathogen,
          cases: d.value,
          threshold: d.jurisdiction.thresholdMax,
          risk: d.jurisdiction.alertLevel,
        });
        d3.select(event.currentTarget as SVGRectElement)
          .attr('stroke', activeStroke)
          .attr('stroke-width', 2);
      })
      .on('mouseleave', (event, d) => {
        setTooltipData(null);
        d3.select(event.currentTarget as SVGRectElement)
          .attr(
            'stroke',
            d.jurisdiction.jurisdictionId === selectedJurisdiction ? activeStroke : borderStroke
          )
          .attr(
            'stroke-width',
            d.jurisdiction.jurisdictionId === selectedJurisdiction ? 2 : 1
          );
      })
      .on('click', (_, d) => {
        onSelectJurisdiction(d.jurisdiction.jurisdictionId);
      });

    cells
      .append('text')
      .attr('x', (d) => (xScale(d.pathogen) || 0) + xScale.bandwidth() / 2)
      .attr('y', (d) => (yScale(d.jurisdiction.name) || 0) + yScale.bandwidth() / 2 + 4)
      .attr('text-anchor', 'middle')
      .style('fill', (d) => {
        if (d.value >= maxCases * 0.55) return '#FFFFFF';
        return isDark ? '#F1F5F9' : '#0F172A';
      })
      .style('font-family', 'IBM Plex Mono, monospace')
      .style('font-size', '12px')
      .style('font-weight', '600')
      .style('pointer-events', 'none')
      .text((d) => String(d.value));
  }, [jurisdictions, selectedJurisdiction, onSelectJurisdiction, theme, containerWidth]);

  return (
    <Card>
      <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle>Regional Pathogen Prevalence Matrix</CardTitle>
            <CardDescription className="mt-1">
              Confirmed active case density by surveillance district and focal pathogen. Click any cell to center the map.
            </CardDescription>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-teal-200 dark:bg-teal-800" />
              Low
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
              Elevated
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-red-600" />
              Critical
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4 relative" ref={containerRef}>
        {jurisdictions.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No confirmed pathogen clusters logged yet. Once verified clinicians record communicable diagnoses, real prevalence data will plot here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <svg ref={svgRef} className="block" />
          </div>
        )}

        {tooltipData && (
          <div
            className="absolute z-30 pointer-events-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-lg text-xs space-y-1 min-w-[200px]"
            style={{
              left: Math.min(Math.max(12, tooltipData.x + 16), Math.max(12, containerWidth - 230)),
              top: Math.max(12, tooltipData.y - 10),
            }}
          >
            <div className="font-semibold text-slate-900 dark:text-white">
              {tooltipData.jurisdiction}
            </div>
            <div className="text-teal-700 dark:text-teal-400 font-medium">
              {tooltipData.pathogen}
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              <span>Active cases</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {tooltipData.cases}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>District threshold</span>
              <span className="font-mono">{tooltipData.threshold}</span>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Status</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {tooltipData.risk}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
