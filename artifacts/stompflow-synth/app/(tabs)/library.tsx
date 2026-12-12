import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ActionButton, StatusMessage, StudioScreen, Tag } from '@/components/StudioUI';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';

type LibraryMode = 'patches' | 'patterns';

export default function LibraryScreen() {
  const { state, selectPatch, saveCurrentPatch, deleteUserPatch, selectPattern, saveCurrentPattern, factoryPatches, factoryPatterns } = useStudio();
  const colors = useColors();
  const [mode, setMode] = useState<LibraryMode>('patches');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const allPatches = [...state.userPatches, ...factoryPatches];
  const allPatterns = [...state.userPatterns, ...factoryPatterns];

  const saveNamedItem = () => {
    try {
      if (mode === 'patches') saveCurrentPatch(name);
      else saveCurrentPattern(name);
      setName('');
      setMessage(mode === 'patches' ? 'Patch saved to your library.' : 'Pattern saved to your library.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save this item.');
    }
  };

  const rackPanes: RackPaneDefinition[] = [
    {
      id: 'save-item',
      title: 'Save to Library',
      children: (
        <>
          <View style={styles.modeRow}>
            {(['patches', 'patterns'] as const).map((item) => {
              const active = mode === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => { setMode(item); setName(''); setMessage(''); }}
                  testID={`library-tab-${item}`}
                  style={[styles.modeButton, { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? `${colors.primary}20` : colors.muted }]}
                >
                  <Text style={[styles.modeText, { color: active ? colors.primary : colors.mutedForeground }]}>{item.toUpperCase()}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{mode === 'patches' ? 'PATCH NAME' : 'PATTERN NAME'}</Text>
          <TextInput
            accessibilityLabel={mode === 'patches' ? 'Patch name' : 'Pattern name'}
            value={name}
            onChangeText={setName}
            placeholder={mode === 'patches' ? 'Name this patch' : 'Name this pattern'}
            placeholderTextColor={colors.mutedForeground}
            maxLength={36}
            autoCapitalize="characters"
            returnKeyType="done"
            onSubmitEditing={saveNamedItem}
            testID="library-item-name"
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
          />
          <ActionButton
            label={mode === 'patches' ? 'SAVE CURRENT PATCH' : 'SAVE CURRENT PATTERN'}
            onPress={saveNamedItem}
            testID="library-save-current"
          />
          {message ? <StatusMessage tone={message.includes('Enter') || message.includes('Could not') ? 'error' : 'secondary'}>{message}</StatusMessage> : null}
        </>
      ),
    },
    {
      id: 'patches',
      title: 'Patch Bank',
      trailing: <Tag>{allPatches.length} ITEMS</Tag>,
      children: (
        <>
          <Text style={[styles.currentItem, { color: colors.mutedForeground }]}>Current: {state.activePatch.bankCode} · {state.activePatch.name}</Text>
          {allPatches.map((patch) => {
            const selected = patch.id === state.activePatch.id || patch.bankCode === state.activePatch.bankCode && patch.name === state.activePatch.name;
            const custom = !patch.id.startsWith('factory-');
            return (
              <View key={patch.id} style={[styles.listItem, { borderColor: colors.border }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Select patch ${patch.bankCode} ${patch.name}`}
                  accessibilityState={{ selected }}
                  onPress={() => { selectPatch(patch); setMessage(`Loaded ${patch.name}.`); }}
                  testID={`library-patch-${patch.bankCode}`}
                  style={styles.itemButton}
                >
                  <View style={styles.itemCopy}>
                    <Text style={[styles.itemTitle, { color: colors.foreground }]} numberOfLines={1}>{patch.name}</Text>
                    <Text style={[styles.itemMeta, { color: colors.mutedForeground }]}>{patch.bankCode} · {patch.category}</Text>
                  </View>
                  <Tag tone={selected ? 'secondary' : custom ? 'primary' : 'muted'}>{selected ? 'LOADED' : custom ? 'USER' : 'FACTORY'}</Tag>
                </Pressable>
                {custom ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete patch ${patch.name}`}
                    hitSlop={8}
                    onPress={() => Alert.alert('Delete patch?', `Remove ${patch.name} from this device?`, [
                      { text: 'Keep', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteUserPatch(patch.id) },
                    ])}
                    testID={`delete-patch-${patch.id}`}
                    style={styles.deleteButton}
                  ><Ionicons name="trash-outline" size={18} color={colors.destructive} /></Pressable>
                ) : null}
              </View>
            );
          })}
        </>
      ),
    },
    {
      id: 'patterns',
      title: 'Pattern Bank',
      trailing: <Tag tone="secondary">{allPatterns.length} ITEMS</Tag>,
      children: allPatterns.map((pattern) => {
        const selected = pattern.id === state.activePatternId;
        const custom = !pattern.id.startsWith('pat_');
        return (
          <Pressable
            key={pattern.id}
            accessibilityRole="button"
            accessibilityLabel={`Load pattern ${pattern.name}`}
            accessibilityState={{ selected }}
            onPress={() => { selectPattern(pattern); setMessage(`Loaded ${pattern.name}.`); }}
            testID={`library-pattern-${pattern.id}`}
            style={[styles.patternItem, { borderColor: selected ? colors.secondary : colors.border, backgroundColor: selected ? `${colors.secondary}12` : colors.background }]}
          >
            <View style={styles.itemCopy}>
              <Text style={[styles.itemTitle, { color: colors.foreground }]} numberOfLines={1}>{pattern.name}</Text>
              <Text style={[styles.itemMeta, { color: colors.mutedForeground }]}>{pattern.bpm} BPM · {pattern.tracks.map((track) => track.length).join(' / ')} steps{custom ? ' · USER' : ''}</Text>
            </View>
            <Ionicons name={selected ? 'checkmark-circle' : 'play-circle-outline'} size={21} color={selected ? colors.secondary : colors.mutedForeground} />
          </Pressable>
        );
      }),
    },
  ];

  return (
    <StudioScreen eyebrow="LOCAL STUDIO / PATCH BANK" title="Library" subtitle="Keep custom patches and four-track patterns on this device, ready for the next session.">
      <RackWorkspace workspaceId="library" panes={rackPanes} />
    </StudioScreen>
  );
}

const styles = StyleSheet.create({
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  modeButton: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  modeText: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 1 },
  fieldLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.2, marginBottom: 7 },
  input: { height: 48, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontFamily: 'Inter_500Medium', fontSize: 15, marginBottom: 11 },
  currentItem: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 8, marginBottom: 4 },
  listItem: { minHeight: 60, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center' },
  itemButton: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemCopy: { flex: 1, minWidth: 0, paddingRight: 4 },
  itemTitle: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  itemMeta: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 4 },
  deleteButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  patternItem: { minHeight: 64, borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
