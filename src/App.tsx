import { Viewer } from './scene/Viewer';
import { useState } from 'react';
import type { CuboidHover } from './types/pandaset';
import { Tooltip } from './ui/Tooltip';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { CacheHud } from './ui/CacheHud';
import { Timeline } from './ui/Timeline';

export function App() {
    const [hoveredCuboid, setHoveredCuboid] = useState<CuboidHover | null>(null);

    return (
        <>
            <ErrorBoundary>
                <Viewer onHover={setHoveredCuboid} />;
            </ErrorBoundary>
            <CacheHud />
            <Tooltip hoveredCuboid={hoveredCuboid} />
            <Timeline />
        </>
    );
}