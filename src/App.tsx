import { Viewer } from './scene/Viewer';
import { useState } from 'react';
import type { CuboidHover } from './types/pandaset';
import { Tooltip } from './ui/Tooltip';
import { FrameStepper } from './ui/FrameStepper';

export function App() {
    const [hoveredCuboid, setHoveredCuboid] = useState<CuboidHover | null>(null);
    
    return (
        <>
            <Viewer onHover={setHoveredCuboid} />;
            <Tooltip hoveredCuboid={hoveredCuboid} />
            <FrameStepper />
        </>
    );
}