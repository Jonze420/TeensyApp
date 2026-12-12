import React from 'react';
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
  const ringSize = Math.max(150, Math.min(width - 70, height * 0.29, 295));

  const emergencyStop = async () => {
    await loopz.emergencyStop();
    transport.stop();
    stopAllSynthNotes();
  };

  return (
    <View style={styles.workspace}>
      <View style={styles.ringArea}>
        <LoopzRingBoard
          tracks={loopz.layers}
          progress={loopz.progress}
          size={ringSize}
          onOffset={(id, offsetPct) => loopz.updateLayer(id, { offsetPct })}
        />
      </View>
      {!loopz.isHydrated ? (
        <StatusMessage>Restoring offline audio layers…</StatusMessage>
      ) : null}
      <LoopzDrawer
        state={state}
        update={update}
        loopz={loopz}
        onEmergencyStop={() => { void emergencyStop(); }}
        onOpenProjects={() => router.push('/projects')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { flex: 1, minHeight: 0, justifyContent: 'space-between' },
  ringArea: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
});
