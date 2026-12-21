import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { LoopzDrawer } from '@/components/LoopzDrawer';
import { LoopzSessionConsole } from '@/components/LoopzSessionConsole';
import { useLoopz } from '@/contexts/LoopzContext';
import { useStudio } from '@/contexts/StudioContext';
import { useTransport } from '@/contexts/TransportContext';
import { stopAllSynthNotes } from '@/lib/synth-audio';

type DrawerModule = 'session' | 'layers' | 'files';

export function LoopzWorkspace() {
  const router = useRouter();
  const { state, update } = useStudio();
  const loopz = useLoopz();
  const transport = useTransport();
  const [requestedLayerId, setRequestedLayerId] = useState<string | null>(null);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [drawerModule, setDrawerModule] = useState<DrawerModule>('session');
  const [openLayerMenuId, setOpenLayerMenuId] = useState<string | null>(null);
  const selectedLayerId = loopz.layers.some((layer) => layer.id === requestedLayerId)
    ? requestedLayerId
    : loopz.layers[0]?.id ?? null;

  const emergencyStop = async () => {
    await loopz.emergencyStop();
    transport.stop();
    stopAllSynthNotes();
  };

  const openSession = () => {
    setDrawerModule('session');
    setOpenLayerMenuId(null);
    setDrawerExpanded(true);
  };

  const openLayerEditor = (id: string) => {
    setRequestedLayerId(id);
    setDrawerModule('layers');
    setOpenLayerMenuId(id);
    setDrawerExpanded(true);
  };

  return (
    <View style={styles.workspace}>
      <LoopzSessionConsole
        state={state}
        update={update}
        loopz={loopz}
        selectedLayerId={selectedLayerId}
        onSelectLayer={setRequestedLayerId}
        onOpenSession={openSession}
        sessionOpen={drawerExpanded && drawerModule === 'session'}
        onOpenLayerEditor={openLayerEditor}
      />
      <LoopzDrawer
        state={state}
        update={update}
        loopz={loopz}
        selectedLayerId={selectedLayerId}
        onSelectLayer={setRequestedLayerId}
        onOpenProjects={() => router.push('/projects')}
        onEmergencyStop={() => { void emergencyStop(); }}
        expanded={drawerExpanded}
        onExpandedChange={(expanded) => {
          setDrawerExpanded(expanded);
          if (!expanded) setOpenLayerMenuId(null);
        }}
        activeModule={drawerModule}
        onActiveModuleChange={(module) => {
          setDrawerModule(module);
          setOpenLayerMenuId(null);
        }}
        openLayerMenuId={openLayerMenuId}
        onOpenLayerMenuId={setOpenLayerMenuId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { flex: 1, minHeight: 0, gap: 8 },
});
