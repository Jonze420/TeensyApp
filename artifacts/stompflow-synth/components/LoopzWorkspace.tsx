import React, { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { LoopzDrawer } from '@/components/LoopzDrawer';
import { LoopzRingBoard } from '@/components/LoopzRingBoard';
import { StatusMessage } from '@/components/StudioUI';
import { useLoopz } from '@/contexts/LoopzContext';
import { useStudio } from '@/contexts/StudioContext';
import { useTransport } from '@/contexts/TransportContext';
import { stopAllSynthNotes } from '@/lib/synth-audio';

export function LoopzWorkspace() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { state, update } = useStudio();
  const loopz = useLoopz();
  const transport = useTransport();
  const [requestedLayerId, setRequestedLayerId] = useState<string | null>(null);
  const landscape = width > height;
  const ringSize = Math.max(150, Math.min(width - 70, height * (height < 600 ? 0.36 : 0.29), 295));
  const ringAreaMinimum = ringSize + 36;
  const selectedLayerId = loopz.layers.some((layer) => layer.id === requestedLayerId)
    ? requestedLayerId
    : loopz.layers[0]?.id ?? null;

  const emergencyStop = async () => {
    await loopz.emergencyStop();
    transport.stop();
    stopAllSynthNotes();
  };

  return (
    <View style={[styles.workspace, landscape && styles.landscapeWorkspace]}>
      <View
        style={[
          styles.ringArea,
          { minHeight: ringAreaMinimum },
          landscape && styles.landscapeRingArea,
        ]}
      >
        <LoopzRingBoard
          tracks={loopz.layers}
          progress={loopz.progress}
          size={ringSize}
          selectedId={selectedLayerId}
          onSelect={setRequestedLayerId}
          onOffset={(id, offsetPct) => loopz.updateLayer(id, { offsetPct })}
        />
        {!loopz.isHydrated ? <StatusMessage>Restoring offline audio layers…</StatusMessage> : null}
      </View>
      <LoopzDrawer
        state={state}
        update={update}
        loopz={loopz}
        selectedLayerId={selectedLayerId}
        onSelectLayer={setRequestedLayerId}
        landscape={landscape}
        onEmergencyStop={() => { void emergencyStop(); }}
        onOpenProjects={() => router.push('/projects')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { flex: 0, justifyContent: 'space-between' },
  ringArea: { flex: 0, alignItems: 'center', justifyContent: 'center' },
  landscapeWorkspace: { minHeight: 210, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 12 },
  landscapeRingArea: { flexBasis: '32%', minWidth: 168, maxWidth: 280, minHeight: 194 },
});
