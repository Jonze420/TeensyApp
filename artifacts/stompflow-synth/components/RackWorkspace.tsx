import React, { ReactNode, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Panel, ActionButton } from '@/components/StudioUI';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';
import type { RackLayout } from '@/constants/studio';

export type RackPaneDefinition = {
  id: string;
  title: string;
  children: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  actions?: ReactNode;
  detachable?: boolean;
};

function RackControl({
  label,
  icon,
  onPress,
  disabled = false,
  testID,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  disabled?: boolean;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      hitSlop={4}
      style={({ pressed }) => [
        styles.control,
        { borderColor: colors.border, backgroundColor: colors.background, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={15} color={colors.secondary} />
    </Pressable>
  );
}

export function RackWorkspace({
  workspaceId,
  panes,
}: {
  workspaceId: string;
  panes: RackPaneDefinition[];
}) {
  const { state, update } = useStudio();
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [detachedPaneId, setDetachedPaneId] = useState<string | null>(null);
  const canUseColumns = width >= 760 || (width > height && width >= 640);
  const paneIds = panes.map((pane) => pane.id);
  const defaultPaneOrder = workspaceId === 'synth'
    ? [...panes].sort((a, b) => {
      const priority: Record<string, number> = {
        performance: 0,
        arpeggiator: 1,
        'voice-bank': 2,
        'voice-engine': 3,
        'ad202-module': 4,
        synthesis: 5,
        'hardware-midi': 6,
      };
      return (priority[a.id] ?? 100) - (priority[b.id] ?? 100);
    }).map((pane) => pane.id)
    : paneIds;
  const saved = state.workspaceLayouts[workspaceId];
  const layout: RackLayout = {
    order: [...(saved?.order ?? []).filter((id) => paneIds.includes(id)), ...defaultPaneOrder.filter((id) => !saved?.order?.includes(id))],
    collapsed: (saved?.collapsed ?? []).filter((id) => paneIds.includes(id)),
    sizes: saved?.sizes ?? {},
    halfWidth: (saved?.halfWidth ?? []).filter((id) => paneIds.includes(id)),
  };

  const saveLayout = (next: RackLayout) => {
    update({ workspaceLayouts: { ...state.workspaceLayouts, [workspaceId]: next } });
  };
  const orderedPanes = layout.order.flatMap((id) => {
    const pane = panes.find((item) => item.id === id);
    return pane ? [pane] : [];
  });
  const movePane = (paneId: string, direction: -1 | 1) => {
    const index = layout.order.indexOf(paneId);
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= layout.order.length) return;
    const order = [...layout.order];
    [order[index], order[nextIndex]] = [order[nextIndex], order[index]];
    saveLayout({ ...layout, order });
  };
  const toggleCollapsed = (paneId: string) => {
    const collapsed = layout.collapsed.includes(paneId)
      ? layout.collapsed.filter((id) => id !== paneId)
      : [...layout.collapsed, paneId];
    saveLayout({ ...layout, collapsed });
  };
  const cycleSize = (paneId: string) => {
    const current = layout.sizes[paneId] ?? 'standard';
    const next = current === 'standard' ? 'compact' : current === 'compact' ? 'tall' : 'standard';
    saveLayout({ ...layout, sizes: { ...layout.sizes, [paneId]: next } });
  };
  const toggleHalfWidth = (paneId: string) => {
    const halfWidth = layout.halfWidth.includes(paneId)
      ? layout.halfWidth.filter((id) => id !== paneId)
      : [...layout.halfWidth, paneId];
    saveLayout({ ...layout, halfWidth });
  };
  const resetLayout = () => {
    const workspaceLayouts = { ...state.workspaceLayouts };
    delete workspaceLayouts[workspaceId];
    update({ workspaceLayouts });
  };
  const setPaneSize = (paneId: string, size: 'compact' | 'standard' | 'tall') => {
    saveLayout({ ...layout, sizes: { ...layout.sizes, [paneId]: size } });
  };
  const detachedPane = orderedPanes.find((pane) => pane.id === detachedPaneId);

  return (
    <View style={styles.workspace}>
      <View style={[styles.toolbar, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <View style={styles.toolbarCopy}>
          <Ionicons name="grid-outline" size={16} color={colors.secondary} />
          <Text style={[styles.toolbarLabel, { color: colors.mutedForeground }]}>WORKSPACE RACK</Text>
        </View>
        <View style={styles.toolbarActions}>
          <ActionButton
            label="OPEN ALL"
            compact
            secondary
            onPress={() => saveLayout({ ...layout, collapsed: [] })}
            testID={`${workspaceId}-expand-all`}
          />
          <ActionButton
            label="CLOSE ALL"
            compact
            onPress={() => saveLayout({ ...layout, collapsed: [...paneIds] })}
            testID={`${workspaceId}-collapse-all`}
          />
          <ActionButton label="RESET" compact onPress={resetLayout} testID={`${workspaceId}-reset-layout`} />
        </View>
      </View>

      <View style={styles.rackGrid}>
        {orderedPanes.map((pane, index) => {
          const collapsed = layout.collapsed.includes(pane.id);
          const size = layout.sizes[pane.id] ?? 'standard';
          const halfWidth = canUseColumns && layout.halfWidth.includes(pane.id);
          const surfaceStyle = halfWidth ? styles.halfPanel : styles.fullPanel;
          return (
            <View key={pane.id} style={surfaceStyle}>
              <Panel style={styles.panel}>
                <View style={[styles.panelHeader, { borderBottomColor: colors.border }]}>
                  <RackControl
                    label={`${collapsed ? 'Expand' : 'Collapse'} ${pane.title}`}
                    icon={collapsed ? 'chevron-forward' : 'chevron-down'}
                    onPress={() => toggleCollapsed(pane.id)}
                    testID={`${workspaceId}-${pane.id}-collapse`}
                  />
                  {pane.leading}
                  <Text accessibilityRole="header" numberOfLines={2} style={[styles.panelTitle, { color: colors.foreground }]}>{pane.title}</Text>
                  {pane.trailing}
                  {pane.actions}
                  <View style={styles.panelControls}>
                    <RackControl
                      label={`Move ${pane.title} up`}
                      icon="chevron-up"
                      onPress={() => movePane(pane.id, -1)}
                      disabled={index === 0}
                      testID={`${workspaceId}-${pane.id}-move-up`}
                    />
                    <RackControl
                      label={`Move ${pane.title} down`}
                      icon="chevron-down"
                      onPress={() => movePane(pane.id, 1)}
                      disabled={index === orderedPanes.length - 1}
                      testID={`${workspaceId}-${pane.id}-move-down`}
                    />
                    {pane.detachable ? (
                      <RackControl
                        label={`${detachedPaneId === pane.id ? 'Attach' : 'Detach'} ${pane.title}`}
                        icon={detachedPaneId === pane.id ? 'return-down-back-outline' : 'open-outline'}
                        onPress={() => {
                          if (detachedPaneId === pane.id) {
                            setDetachedPaneId(null);
                          } else {
                            saveLayout({ ...layout, collapsed: layout.collapsed.filter((id) => id !== pane.id) });
                            setDetachedPaneId(pane.id);
                          }
                        }}
                        testID={`${workspaceId}-${pane.id}-detach`}
                      />
                    ) : null}
                    {canUseColumns ? (
                      <RackControl
                        label={`${halfWidth ? 'Make full width' : 'Make half width'} ${pane.title}`}
                        icon={halfWidth ? 'resize-outline' : 'grid-outline'}
                        onPress={() => toggleHalfWidth(pane.id)}
                        testID={`${workspaceId}-${pane.id}-width`}
                      />
                    ) : (
                      <RackControl
                        label={`Change ${pane.title} panel size`}
                        icon="resize-outline"
                        onPress={() => cycleSize(pane.id)}
                        testID={`${workspaceId}-${pane.id}-size`}
                      />
                    )}
                  </View>
                </View>
                {!collapsed ? (
                  detachedPaneId === pane.id ? (
                    <View style={[styles.detachedPlaceholder, { borderColor: colors.border, backgroundColor: colors.muted }]}>
                      <Ionicons name="open-outline" size={18} color={colors.secondary} />
                      <Text style={[styles.detachedHint, { color: colors.mutedForeground }]}>Performance Deck is in its floating window.</Text>
                      <ActionButton label="ATTACH PANEL" compact secondary onPress={() => setDetachedPaneId(null)} testID={`${workspaceId}-${pane.id}-attach`} />
                    </View>
                  ) : size === 'compact' ? (
                    <ScrollView nestedScrollEnabled style={styles.compactBody} showsVerticalScrollIndicator>
                      {pane.children}
                    </ScrollView>
                  ) : (
                    <View style={size === 'tall' ? styles.tallBody : undefined}>{pane.children}</View>
                  )
                ) : null}
              </Panel>
            </View>
          );
        })}
      </View>
      {detachedPane ? (
        <DetachedRackPane
          pane={detachedPane}
          size={layout.sizes[detachedPane.id] ?? 'standard'}
          onSizeChange={(size) => setPaneSize(detachedPane.id, size)}
          onAttach={() => setDetachedPaneId(null)}
          screenWidth={width}
          screenHeight={height}
        />
      ) : null}
    </View>
  );
}

function DetachedRackPane({
  pane,
  size,
  onSizeChange,
  onAttach,
  screenWidth,
  screenHeight,
}: {
  pane: RackPaneDefinition;
  size: 'compact' | 'standard' | 'tall';
  onSizeChange: (size: 'compact' | 'standard' | 'tall') => void;
  onAttach: () => void;
  screenWidth: number;
  screenHeight: number;
}) {
  const colors = useColors();
  const position = useRef({ x: 0, y: 0 });
  const dragStart = useRef({ x: 0, y: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  position.current = offset;
  const modalWidth = Math.min(screenWidth - 24, size === 'compact' ? 390 : size === 'tall' ? 720 : 560);
  const modalHeight = Math.min(screenHeight - 40, size === 'compact' ? 480 : size === 'tall' ? screenHeight - 40 : 680);
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { dragStart.current = position.current; },
    onPanResponderMove: (_event, gesture) => {
      const maxX = Math.max(0, (screenWidth - modalWidth) / 2);
      const maxY = Math.max(0, (screenHeight - modalHeight) / 2);
      setOffset({
        x: Math.max(-maxX, Math.min(maxX, dragStart.current.x + gesture.dx)),
        y: Math.max(-maxY, Math.min(maxY, dragStart.current.y + gesture.dy)),
      });
    },
  }), [modalHeight, modalWidth, screenHeight, screenWidth]);
  const sizes: ('compact' | 'standard' | 'tall')[] = ['compact', 'standard', 'tall'];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onAttach} statusBarTranslucent>
      <View style={styles.detachedOverlay}>
        <View
          style={[
            styles.detachedWindow,
            {
              width: modalWidth,
              height: modalHeight,
              borderColor: colors.border,
              backgroundColor: colors.background,
              transform: [{ translateX: offset.x }, { translateY: offset.y }],
            },
          ]}
          testID={`${pane.id}-floating-window`}
        >
          <View style={[styles.detachedHeader, { borderBottomColor: colors.border }]}>
            <View {...panResponder.panHandlers} style={styles.detachedDragHandle}>
              <Ionicons name="move-outline" size={16} color={colors.secondary} />
              <View style={styles.detachedHeaderCopy}>
                <Text style={[styles.detachedWindowTitle, { color: colors.foreground }]}>{pane.title}</Text>
                <Text style={[styles.detachedWindowHint, { color: colors.mutedForeground }]}>DRAG TO MOVE</Text>
              </View>
            </View>
            <View style={styles.detachedWindowActions}>
              {sizes.map((option, index) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={`Resize ${pane.title} ${option}`}
                  accessibilityState={{ selected: size === option }}
                  onPress={() => onSizeChange(option)}
                  style={[
                    styles.detachedSizeButton,
                    {
                      borderColor: size === option ? colors.primary : colors.border,
                      backgroundColor: size === option ? `${colors.primary}22` : colors.card,
                    },
                  ]}
                >
                  <Text style={[styles.detachedSizeText, { color: size === option ? colors.primary : colors.mutedForeground }]}>{['S', 'M', 'L'][index]}</Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Attach ${pane.title} to rack`}
                onPress={onAttach}
                style={[styles.detachedAttachButton, { borderColor: colors.border, backgroundColor: colors.card }]}
              >
                <Ionicons name="return-down-back-outline" size={17} color={colors.secondary} />
              </Pressable>
            </View>
          </View>
          <ScrollView style={styles.detachedContent} contentContainerStyle={styles.detachedContentInner} showsVerticalScrollIndicator>
            {pane.children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  workspace: { width: '100%' },
  toolbar: { minHeight: 52, borderWidth: 1, borderRadius: 11, paddingHorizontal: 9, paddingVertical: 7, marginTop: 7, marginBottom: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  toolbarCopy: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toolbarLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.8 },
  toolbarActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 4 },
  rackGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1 },
  fullPanel: { width: '100%' },
  halfPanel: { width: '48%', flexGrow: 1, flexShrink: 1, minWidth: 300 },
  panel: { marginTop: 10, padding: 12 },
  panelHeader: { minHeight: 42, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, paddingBottom: 9, marginBottom: 10, borderBottomWidth: 1 },
  panelTitle: { flex: 1, minWidth: 90, fontFamily: 'Inter_700Bold', fontSize: 13, letterSpacing: 0.25 },
  panelControls: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  control: { width: 30, height: 30, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  compactBody: { maxHeight: 190 },
  tallBody: { minHeight: 300 },
  detachedPlaceholder: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8, alignItems: 'flex-start' },
  detachedHint: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  detachedOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  detachedWindow: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.48, shadowRadius: 22, elevation: 18 },
  detachedHeader: { minHeight: 58, borderBottomWidth: 1, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  detachedDragHandle: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  detachedHeaderCopy: { minWidth: 0, gap: 2 },
  detachedWindowTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  detachedWindowHint: { fontFamily: 'Inter_700Bold', fontSize: 7, letterSpacing: 1 },
  detachedWindowActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  detachedSizeButton: { width: 27, height: 27, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  detachedSizeText: { fontFamily: 'Inter_700Bold', fontSize: 9 },
  detachedAttachButton: { width: 30, height: 30, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  detachedContent: { flex: 1 },
  detachedContentInner: { padding: 12, paddingBottom: 24 },
});
