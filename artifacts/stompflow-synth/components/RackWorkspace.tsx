import React, { ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
  const canUseColumns = width >= 760 || (width > height && width >= 640);
  const paneIds = panes.map((pane) => pane.id);
  const saved = state.workspaceLayouts[workspaceId];
  const layout: RackLayout = {
    order: [...(saved?.order ?? []).filter((id) => paneIds.includes(id)), ...paneIds.filter((id) => !saved?.order?.includes(id))],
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

  return (
    <View style={styles.workspace}>
      <View style={[styles.toolbar, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <View style={styles.toolbarCopy}>
          <Ionicons name="grid-outline" size={16} color={colors.secondary} />
          <Text style={[styles.toolbarLabel, { color: colors.mutedForeground }]}>WORKSPACE RACK</Text>
        </View>
        <View style={styles.toolbarActions}>
          <ActionButton
            label="EXPAND ALL"
            compact
            secondary
            onPress={() => saveLayout({ ...layout, collapsed: [] })}
            testID={`${workspaceId}-expand-all`}
          />
          <ActionButton
            label="COLLAPSE ALL"
            compact
            onPress={() => saveLayout({ ...layout, collapsed: [...paneIds] })}
            testID={`${workspaceId}-collapse-all`}
          />
          <ActionButton label="RESET" compact onPress={resetLayout} testID={`${workspaceId}-reset-layout`} />
        </View>
        <Text style={[styles.toolbarHint, { color: colors.mutedForeground }]}>Use the arrows to rearrange panels. Layout saves on this device.</Text>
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
                  size === 'compact' ? (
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
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { width: '100%' },
  toolbar: { borderWidth: 1, borderRadius: 11, padding: 11, marginTop: 12, marginBottom: 3 },
  toolbarCopy: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 8 },
  toolbarLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.3 },
  toolbarActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  toolbarHint: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, marginTop: 7 },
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
});
