import React from 'react';
import { StudioScreen } from '@/components/StudioUI';
import { LoopzWorkspace } from '@/components/LoopzWorkspace';

export default function LoopzScreen() {
  return (
    <StudioScreen
      eyebrow="STOMPFLOW STUDIOS / LOOPZ"
      title="Build the take."
    >
      <LoopzWorkspace />
    </StudioScreen>
  );
}
