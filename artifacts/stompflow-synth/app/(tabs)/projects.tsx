import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ActionButton, StatusMessage, StudioScreen, Tag } from '@/components/StudioUI';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { applyProjectBundle, makeProjectBundle, type LoopzPortableLayer } from '@/constants/studio';
import { useLoopz } from '@/contexts/LoopzContext';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';
import {
  createStompFlow420Project,
  convertStompFlow420Project,
  encodeBytesBase64,
  encodeMonoPcmWav,
  LOOPZ_MAX_PROJECT_BYTES,
  STOMPFLOW_420_IMPORT_MAX_BYTES,
  validatePortableLayers,
} from '@/lib/loopz-project';
import { convertLoopzPresetArchive } from '@/lib/loopz-preset';

function safeFileName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'stompflow_session';
}

export default function ProjectsScreen() {
  const { state, update, saveProject, loadProject, deleteProject, importText, storageError } = useStudio();
  const loopz = useLoopz();
  const colors = useColors();
  const [message, setMessage] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const projectName = state.projectName;

  const exportProject = async () => {
    setIsWorking(true);
    setMessage('');
    try {
      const portableLayers = await loopz.exportPortableLayers();
      const bundle = makeProjectBundle(state, projectName, portableLayers);
      const contents = JSON.stringify(bundle, null, 2);
      if (contents.length > LOOPZ_MAX_PROJECT_BYTES) {
        throw new Error('This project exceeds the 40 MB .420 file limit. Remove layers or shorten the loop before exporting.');
      }
      const file = new File(Paths.cache, `${safeFileName(projectName)}.420`);
      file.create({ overwrite: true });
      await file.write(contents);
      if (!await Sharing.isAvailableAsync()) {
        throw new Error('File sharing is not available on this device.');
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/vnd.stompflow.420+json',
        dialogTitle: `Export ${safeFileName(projectName)}.420`,
      });
      setMessage(`Exported ${safeFileName(projectName)}.420 for StompFlow Studios.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not export this project.');
    } finally {
      setIsWorking(false);
    }
  };

  const exportLoopzProject = async () => {
    setIsWorking(true);
    setMessage('');
    try {
      const portableLayers = await loopz.exportPortableLayers();
      const contents = createStompFlow420Project({
        projectTitle: projectName,
        bpm: state.loopzSync ? state.bpm : state.loopzBpm,
        bars: state.loopzBars,
        clickEnabled: state.loopzClickEnabled,
        layers: portableLayers,
      });
      const fileName = `${safeFileName(projectName)}-loopz.420`;
      const file = new File(Paths.cache, fileName);
      file.create({ overwrite: true });
      await file.write(contents);
      if (!await Sharing.isAvailableAsync()) {
        throw new Error('File sharing is not available on this device.');
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/vnd.stompflow.420+json',
        dialogTitle: `Export ${fileName}`,
      });
      setMessage(`Exported ${fileName} in the shared StompFlow v2 format.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not export this LOOPZ session.');
    } finally {
      setIsWorking(false);
    }
  };

  const importProject = async () => {
    setIsWorking(true);
    setMessage('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', 'application/octet-stream', 'application/zip', 'application/x-zip-compressed', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) {
        setMessage('Import cancelled.');
        return;
      }
      const asset = result.assets[0];
      const file = new File(asset.uri);
      if ((asset.size ?? file.size) > LOOPZ_MAX_PROJECT_BYTES) {
        throw new Error('This import file is larger than the 40 MB limit.');
      }
      const isLoopzZip = asset.name.toLowerCase().endsWith('.zip')
        || asset.mimeType === 'application/zip'
        || asset.mimeType === 'application/x-zip-compressed';
      if (isLoopzZip) {
        const converted = await convertLoopzPresetArchive(new Uint8Array(await file.arrayBuffer()));
        const portableLayers: LoopzPortableLayer[] = converted.layers.map(({ samples, ...metadata }) => ({
          ...metadata,
          audioBase64: encodeBytesBase64(encodeMonoPcmWav(samples, metadata.sampleRate)),
        }));
        const confirmed = await confirmLoopzReplacement(converted.layers.length, 'LOOPZ preset ZIP');
        if (!confirmed) {
          setMessage('LOOPZ import cancelled. Your current layers were not changed.');
          return;
        }
        await loopz.replacePortableLayers(portableLayers);
        update({
          loopzSync: false,
          loopzBpm: converted.bpm,
          loopzBars: converted.bars,
          loopzClickEnabled: converted.clickEnabled,
        });
        setMessage(`Imported ${converted.layers.length} LOOPZ layers from “${asset.name}”. Export a .420 file to keep this session in the StompFlow format.`);
        return;
      }
      const contents = await file.text();
      if (contents.length > LOOPZ_MAX_PROJECT_BYTES) throw new Error('This project file is larger than the 40 MB import limit.');
      const parsed: unknown = JSON.parse(contents);
      const source420 = typeof parsed === 'object' && parsed !== null && 'format' in parsed
        && (parsed as { format?: unknown }).format === 'stompflow.420';
      if (source420) {
        if (contents.length > STOMPFLOW_420_IMPORT_MAX_BYTES) {
          throw new Error('This StompFlow .420 file is larger than its 10 MB format limit.');
        }
        const converted = convertStompFlow420Project(parsed);
        const confirmed = await confirmLoopzReplacement(converted.layers.length, 'StompFlow .420');
        if (!confirmed) {
          setMessage('StompFlow .420 import cancelled. Your current LOOPZ layers were not changed.');
          return;
        }
        await loopz.replacePortableLayers(converted.layers);
        update({
          loopzSync: false,
          loopzBpm: converted.bpm,
          loopzBars: converted.bars,
          ...(typeof converted.clickEnabled === 'boolean' ? { loopzClickEnabled: converted.clickEnabled } : {}),
        });
        setMessage(`Imported ${converted.layers.length} LOOPZ layers from “${converted.projectTitle}”. Synth settings were kept. Export a Synth .420 to save this converted session.`);
        return;
      }
      const project = typeof parsed === 'object' && parsed !== null && 'format' in parsed
        && (parsed as { format?: unknown }).format === 'stompflow-studios-420';
      let importedLayers: unknown = undefined;
      if (project) {
        applyProjectBundle(state, parsed);
        const metadata = typeof parsed === 'object' && parsed !== null && 'loopzMetadata' in parsed
          ? (parsed as { loopzMetadata?: unknown }).loopzMetadata
          : undefined;
        if (typeof metadata === 'object' && metadata !== null) {
          const loopzMetadata = metadata as { hasBuffer?: unknown; layers?: unknown };
          if (loopzMetadata.hasBuffer === true && !Array.isArray(loopzMetadata.layers)) {
            throw new Error('This project says it contains LOOPZ audio, but its .420 file has no layer data.');
          }
          if (Array.isArray(loopzMetadata.layers)) importedLayers = validatePortableLayers(loopzMetadata.layers);
        }
        const layerCount = Array.isArray(importedLayers) ? importedLayers.length : 0;
        const confirmed = await confirmProjectReplacement(Array.isArray(importedLayers) ? layerCount : null);
        if (!confirmed) {
          setMessage('Import cancelled. Your current project and LOOPZ layers were not changed.');
          return;
        }
        if (Array.isArray(importedLayers)) await loopz.replacePortableLayers(importedLayers);
      }
      const imported = importText(contents);
      setMessage(imported.kind === 'project'
        ? `Loaded StompFlow project “${asset.name}” with ${Array.isArray(importedLayers) ? importedLayers.length : loopz.layers.length} LOOPZ layers.`
        : `Imported ${imported.count} patches from ${asset.name}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not read this project file.');
    } finally {
      setIsWorking(false);
    }
  };

  const keepSnapshot = () => {
    try {
      const saved = saveProject(projectName);
      setMessage(`Saved “${saved.projectName}” to this device.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save this project.');
    }
  };

  const confirmProjectReplacement = async (layerCount: number | null) => {
    const loopzDescription = layerCount === null
      ? 'This older file has no embedded LOOPZ layers, so existing local audio will stay.'
      : `${layerCount} LOOPZ audio layer${layerCount === 1 ? '' : 's'} will replace the current layers.`;
    const description = `This replaces the synth patch, sequence, arpeggiator, pedalboard, and tempo. ${loopzDescription} Export your current .420 first if you want a complete backup.`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') return window.confirm(`Import this .420 project?\n\n${description}`);
    return await new Promise<boolean>((resolve) => {
      Alert.alert('Replace current project?', description, [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Import .420', style: 'destructive', onPress: () => resolve(true) },
      ]);
    });
  };

  const confirmLoopzReplacement = async (layerCount: number, source: string) => {
    const description = `This replaces the current LOOPZ audio layers and clock settings with ${layerCount} layers from the ${source}. Your synth, sequencer, and pedalboard will stay unchanged.`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') return window.confirm(`Import this LOOPZ save?\n\n${description}`);
    return await new Promise<boolean>((resolve) => {
      Alert.alert('Replace LOOPZ layers?', description, [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Import LOOPZ audio', style: 'destructive', onPress: () => resolve(true) },
      ]);
    });
  };

  const rackPanes: RackPaneDefinition[] = [
    {
      id: 'active-project',
      title: 'Active Project',
      trailing: <Tag tone="secondary">OFFLINE</Tag>,
      children: (
        <>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>PROJECT TITLE</Text>
          <TextInput
            accessibilityLabel="Project title"
            value={projectName}
            onChangeText={(projectName) => update({ projectName })}
            placeholder="Name this StompFlow session"
            placeholderTextColor={colors.mutedForeground}
            maxLength={36}
            autoCapitalize="characters"
            returnKeyType="done"
            testID="project-name"
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
          />
          <View style={styles.actions}>
            <ActionButton label="SAVE SNAPSHOT" onPress={keepSnapshot} testID="save-project" />
            <ActionButton label={isWorking ? 'WORKING…' : 'EXPORT .420'} secondary disabled={isWorking || loopz.isBusy} onPress={() => void exportProject()} testID="export-420" />
            <ActionButton label={isWorking ? 'WORKING…' : 'EXPORT LOOPZ .420'} secondary disabled={isWorking || loopz.isBusy || !loopz.isHydrated} onPress={() => void exportLoopzProject()} testID="export-loopz-420" />
          </View>
          <View style={[styles.formatCard, { borderColor: colors.border, backgroundColor: colors.muted }]}>
            <View style={styles.formatHeader}>
              <Ionicons name="document-text-outline" size={18} color={colors.secondary} />
              <Text style={[styles.formatTitle, { color: colors.foreground }]}>Synth `.420` · v4.2.0</Text>
            </View>
            <Text style={[styles.formatCopy, { color: colors.mutedForeground }]}>Patch parameters · arpeggiator · 4-track polymetric sequence · 24 PPQN · pedalboard FX · embedded LOOPZ audio</Text>
          </View>
          <View style={[styles.formatCard, { borderColor: colors.border, backgroundColor: colors.muted }]}>
            <View style={styles.formatHeader}>
              <Ionicons name="sync-outline" size={18} color={colors.secondary} />
              <Text style={[styles.formatTitle, { color: colors.foreground }]}>Shared StompFlow `.420` · v2</Text>
            </View>
            <Text style={[styles.formatCopy, { color: colors.mutedForeground }]}>Exports LOOPZ audio, tempo, bars, click, and supported layer controls for LOOPZ. This separate file does not replace the Synth project export.</Text>
          </View>
          {message ? <StatusMessage tone={message.startsWith('Could not') || message.includes('not available') || message.includes('not a StompFlow') ? 'error' : 'secondary'}>{message}</StatusMessage> : null}
          {storageError ? <StatusMessage tone="error">{storageError}</StatusMessage> : null}
        </>
      ),
    },
    {
      id: 'import-project',
      title: 'Open a Project File',
      trailing: <Tag tone="secondary">IMPORT</Tag>,
      children: (
        <>
      <Text style={[styles.importCopy, { color: colors.mutedForeground }]}>Choose a Synth `.420`, a linked StompFlow `.420` with LOOPZ audio, a JSON patch backup, or a legacy LOOPZ preset ZIP. Imported audio is converted into Synth's `.420` format.</Text>
          <ActionButton label={isWorking ? 'WORKING…' : 'CHOOSE .420 / LOOPZ ZIP'} secondary disabled={isWorking || loopz.isBusy} onPress={() => void importProject()} testID="import-project" />
        </>
      ),
    },
    {
      id: 'saved-projects',
      title: 'On This Device',
      trailing: <Tag>{state.savedProjects.length} SAVED</Tag>,
      children: state.savedProjects.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="folder-open-outline" size={25} color={colors.mutedForeground} />
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No saved snapshots yet</Text>
          <Text style={[styles.emptyCopy, { color: colors.mutedForeground }]}>Save a snapshot to keep a named version of this session here.</Text>
        </View>
      ) : state.savedProjects.map((project) => (
        <View key={project.id} style={[styles.projectRow, { borderColor: colors.border }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Load saved project ${project.projectName}`}
            onPress={() => {
              try {
                loadProject(project);
                setMessage(`Loaded “${project.projectName}”.`);
              } catch (error) {
                setMessage(error instanceof Error ? error.message : 'Could not load this snapshot.');
              }
            }}
            testID={`load-project-${project.id}`}
            style={styles.projectPress}
          >
            <Text style={[styles.projectName, { color: colors.foreground }]} numberOfLines={1}>{project.projectName}</Text>
            <Text style={[styles.projectDate, { color: colors.mutedForeground }]}>{new Date(project.updatedAt).toLocaleDateString()}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete saved project ${project.projectName}`}
            hitSlop={8}
            onPress={() => Alert.alert('Delete snapshot?', `Remove “${project.projectName}” from this device?`, [
              { text: 'Keep', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => deleteProject(project.id) },
            ])}
            testID={`delete-project-${project.id}`}
            style={styles.deleteButton}
          ><Ionicons name="trash-outline" size={18} color={colors.destructive} /></Pressable>
        </View>
      )),
    },
    {
      id: 'compatibility',
      title: 'Bundle Compatibility',
      children: <Text style={[styles.formatCopy, { color: colors.mutedForeground }]}>Synth keeps its native `stompflow-studios-420` v4.2.0 export and now offers a separate shared `stompflow.420` v2 export for LOOPZ sessions. It includes up to 8 embedded layers, tempo, bars, click state, and supported layer controls; it does not replace or alter the Synth project. Shared files are limited to 10 MB. Source trim ranges and colors are not represented in Synth's layer model.</Text>,
    },
  ];

  return (
    <StudioScreen eyebrow="STOMPFLOW STUDIOS / .420 FORMAT" title="Projects" subtitle="Export native Synth projects or share LOOPZ sessions in the StompFlow `.420` format.">
      <RackWorkspace workspaceId="projects" panes={rackPanes} />
    </StudioScreen>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.2, marginTop: 15, marginBottom: 7 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontFamily: 'Inter_500Medium', fontSize: 15, marginBottom: 11 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formatCard: { borderWidth: 1, borderRadius: 9, padding: 11, marginTop: 14 },
  formatHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  formatTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  formatCopy: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 8 },
  importCopy: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, marginTop: 8, marginBottom: 12 },
  emptyState: { alignItems: 'center', padding: 15, gap: 5 },
  emptyTitle: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  emptyCopy: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, textAlign: 'center' },
  projectRow: { minHeight: 60, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center' },
  projectPress: { flex: 1, minHeight: 60, justifyContent: 'center' },
  projectName: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  projectDate: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 3 },
  deleteButton: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
});
