import rough from "roughjs";
import type { Options } from "roughjs/bin/core";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

// One generator for the page. Every shape passes a seed, so a drawing is the same
// on each render instead of shimmering.
const gen = rough.generator();

type Point = [number, number];
export type Shape =
    | { kind: "rect"; x: number; y: number; w: number; h: number }
    | { kind: "polygon"; points: Point[] }
    | { kind: "line"; from: Point; to: Point }
    // An SVG path, for curves.
    | { kind: "path"; d: string };

export type Pen = {
    seed: number;
    // CSS colours, so tokens work: "var(--ink)".
    stroke?: string;
    fill?: string;
    fillStyle?: "hachure" | "cross-hatch" | "solid";
    dashed?: boolean;
    strokeWidth?: number;
};

/* Hand-drawn SVG paths for a shape. Colours go on as styles, not attributes, because
      an SVG attribute cannot hold var(). */
export function RoughPaths({ shape, pen }: { shape: Shape; pen: Pen }) {
    const options: Options = {
        seed: pen.seed,
        roughness: 1.3,
        bowing: 1.2,
        strokeWidth: pen.strokeWidth ?? 1.4,
        fill: pen.fill ? "fill" : undefined,
        fillStyle: pen.fillStyle ?? "hachure",
        hachureGap: 5,
        fillWeight: 1,
        strokeLineDash: pen.dashed ? [6, 5] : undefined,
    };
    const drawable =
        shape.kind === "rect"
            ? gen.rectangle(shape.x, shape.y, shape.w, shape.h, options)
            : shape.kind === "polygon"
                ? gen.polygon(shape.points, options)
                : shape.kind === "path"
                    ? gen.path(shape.d, options)
                    : gen.line(...shape.from, ...shape.to, options);

    return gen.toPaths(drawable).map((path, i) => {
        // rough marks fill strokes by giving them the fill colour as their stroke.
        const isFill = path.stroke === "fill" || path.fill === "fill";
        const solid = isFill && path.fill === "fill";
        const style: CSSProperties = solid
            ? { fill: pen.fill, stroke: "none" }
            : { fill: "none", stroke: isFill ? pen.fill : (pen.stroke ?? "currentColor"), strokeWidth: path.strokeWidth, strokeLinecap: "round" };
        return <path key={i} d={path.d} style={style} strokeDasharray={!isFill && pen.dashed ? "6 5" : undefined} />;
    });
}

/* A box with a hand-drawn border. The content lays itself out with ordinary CSS;
      the border is an SVG stretched over it and redrawn whenever the box resizes. */
export function RoughBox({ pen, className, children }: { pen: Pen; className?: string; children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState<{ w: number; h: number } | null>(null);

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={ref} className={cn("relative", className)}>
            {size && (
                <svg aria-hidden width={size.w} height={size.h} className="pointer-events-none absolute inset-0 overflow-visible">
                    <RoughPaths shape={{ kind: "rect", x: 2, y: 2, w: size.w - 4, h: size.h - 4 }} pen={pen} />
                </svg>
            )}
            <div className="relative">{children}</div>
        </div>
    );
}
