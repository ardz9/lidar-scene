import { Viewer } from './scene/Viewer';
import { useState } from 'react';
import type { CuboidHover } from './types/pandaset';
import { Tooltip } from './ui/Tooltip';
import { FrameStepper } from './ui/FrameStepper';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { CacheHud } from './ui/CacheHud';
import { ResidencyStrip } from './ui/ResidencyStrip';

export function App() {
    const [hoveredCuboid, setHoveredCuboid] = useState<CuboidHover | null>(null);

    return (
        <>
            <ErrorBoundary>
                <Viewer onHover={setHoveredCuboid} />;
            </ErrorBoundary>
            <Tooltip hoveredCuboid={hoveredCuboid} />
            <FrameStepper />
            <CacheHud />
            <ResidencyStrip />
        </>
    );
}