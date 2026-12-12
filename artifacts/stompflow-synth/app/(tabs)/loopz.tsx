import React from 'react';
import { StudioScreen } from '@/components/StudioUI';
import { LoopzWorkspace } from '@/components/LoopzWorkspace';

export default function LoopzScreen() {
  return (
    <StudioScreen
      eyebrow="STOMPFLOW STUDIOS / OFFLINE LOOPER"
      title="LOOPZ"
      subtitle="Capture, layer, and arrange audio on the rings. Your session stays on this device."
      scrollable={false}
    >
      <LoopzWorkspace />
    </StudioScreen>
  );
}
