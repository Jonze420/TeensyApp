import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ActionButton, StatusMessage, StudioScreen, Tag } from '@/components/StudioUI';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { makeProjectBundle } from '@/constants/studio';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';

function safeFileName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'stompflow_session';
}

export default function ProjectsScreen() {
  const { state, update, saveProject, loadProject, deleteProject, importText, storageError } = useStudio();
  const colors = useColors();
  const [message, setMessage] = useState('');
  const [isWorking, setIsWorking] = useState(false);
  const projectName = state.projectName;

  const exportProject = async () => {
    setIsWorking(true);
    setMessage('');
    try {
      const bundle = makeProjectBundle(state, projectName);
      const file = new File(Paths.cache, `${safeFileName(projectName)}.420`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(bundle, null, 2));
      if (!await Sharing.isAvailableAsync()) {
        throw new Error('File sharing is not available on this device.');
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/octet-stream',
        dialogTitle: `Export ${safeFileName(projectName)}.420`,
      });
      setMessage(`Exported ${safeFileName(projectName)}.420 for StompFlow Studios.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not export this project.');
    } finally {
      setIsWorking(false);
    }
  };

  const importProject = async () => {
    setIsWorking(true);
    setMessage('');
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', 'application/octet-stream'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) {
        setMessage('Import cancelled.');
        return;
      }
      const file = new File(result.assets[0].uri);
      const contents = await file.text();
      const imported = importText(contents);
      setMessage(imported.kind === 'project'
        ? `Loaded StompFlow project “${result.assets[0].name}”.`
        : `Imported ${imported.count} patches from ${result.assets[0].name}.`);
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
            <ActionButton label={isWorking ? 'WORKING…' : 'EXPORT .420'} secondary disabled={isWorking} onPress={() => void exportProject()} testID="export-420" />
          </View>
          <View style={[styles.formatCard, { borderColor: colors.border, backgroundColor: colors.muted }]}>
            <View style={styles.formatHeader}>
              <Ionicons name="document-text-outline" size={18} color={colors.secondary} />
              <Text style={[styles.formatTitle, { color: colors.foreground }]}>StompFlow Studios · v4.2.0</Text>
            </View>
            <Text style={[styles.formatCopy, { color: colors.mutedForeground }]}>Patch parameters · arpeggiator · 4-track polymetric sequence · 24 PPQN · pedalboard FX · LOOPZ metadata</Text>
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
          <Text style={[styles.importCopy, { color: colors.mutedForeground }]}>Choose a `.420` bundle or a StompFlow JSON patch backup from Files.</Text>
          <ActionButton label={isWorking ? 'WORKING…' : 'CHOOSE .420 OR JSON'} secondary disabled={isWorking} onPress={() => void importProject()} testID="import-project" />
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
      children: <Text style={[styles.formatCopy, { color: colors.mutedForeground }]}>This app reads and writes the `stompflow-studios-420` format, version `4.2.0`. Imported sequence files are checked for four tracks and normalized to the supported 16-step track limit.</Text>,
    },
  ];

  return (
    <StudioScreen eyebrow="STOMPFLOW STUDIOS / .420 FORMAT" title="Projects" subtitle="Import and export the same version 4.2.0 project bundle used by StompFlow Studios.">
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
