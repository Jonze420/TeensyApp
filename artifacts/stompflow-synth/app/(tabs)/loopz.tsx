import React from 'react';
import { useWindowDimensions } from 'react-native';
import { StudioScreen } from '@/components/StudioUI';
import { LoopzWorkspace } from '@/components/LoopzWorkspace';

export default function LoopzScreen() {
  const { width, height } = useWindowDimensions();
  const subtitle = width > height
    ? undefined
    : 'Capture, layer, and arrange audio on the rings. Your session stays on this device.';

  return (
    <StudioScreen
      eyebrow="STOMPFLOW STUDIOS / LOOPZ"
      title="LOOPZ"
      subtitle={subtitle}
    >
      <LoopzWorkspace />
    </StudioScreen>
  );
}
