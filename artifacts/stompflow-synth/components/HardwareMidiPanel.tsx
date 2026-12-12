import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ActionButton, SectionTitle, StatusMessage, Tag } from '@/components/StudioUI';
import { useMidi } from '@/contexts/MidiContext';
import { useColors } from '@/hooks/useColors';

export function HardwareMidiPanel() {
  const colors = useColors();
  const midi = useMidi();
  const connected = midi.activeTransport !== null;
  const statusLabel = connected
    ? `${midi.activeTransport?.toUpperCase()} CONNECTED`
    : midi.bleStatus === 'scanning'
      ? 'SCANNING'
      : midi.bleStatus === 'reconnecting'
        ? 'RECONNECTING'
        : midi.bleStatus === 'error' || midi.lastError
          ? 'CHECK CONNECTION'
        : midi.usbReady
          ? 'USB MIDI READY'
          : 'DISCONNECTED';

  return (
    <View>
      <SectionTitle trailing={<Tag tone={connected ? 'secondary' : 'muted'}>{statusLabel}</Tag>}>
        Hardware MIDI
      </SectionTitle>
      <Text style={[styles.description, { color: colors.mutedForeground }]}>
        Connect a Teensy-compatible BLE-MIDI adapter or a USB MIDI interface. Incoming notes and mapped CC values control the synth.
      </Text>

      <View style={styles.actions}>
        <ActionButton
          label={midi.bleStatus === 'scanning' ? 'SCANNING BLE…' : 'SCAN BLE-MIDI'}
          onPress={() => { void midi.scanBle(); }}
          disabled={midi.bleStatus === 'scanning' || midi.bleStatus === 'connecting'}
          testID="midi-scan-ble"
        />
        <ActionButton
          label={midi.usbReady ? 'REFRESH USB' : 'CONNECT USB MIDI'}
          secondary
          onPress={() => { void midi.connectUsb(); }}
          testID="midi-connect-usb"
        />
      </View>

      {midi.bleDevices.length > 0 ? (
        <View style={styles.deviceGroup}>
          <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>BLE-MIDI DEVICES</Text>
          {midi.bleDevices.map((device) => {
            const isConnected = midi.connectedBleId === device.id;
            return (
              <View
                key={device.id}
                style={[styles.deviceRow, { borderColor: colors.border, backgroundColor: colors.muted }]}
              >
                <View style={styles.deviceText}>
                  <Text style={[styles.deviceName, { color: colors.foreground }]} numberOfLines={1}>{device.name}</Text>
                  {device.rssi !== undefined ? (
                    <Text style={[styles.deviceMeta, { color: colors.mutedForeground }]}>Signal {device.rssi} dBm</Text>
                  ) : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${isConnected ? 'Disconnect from' : 'Connect to'} ${device.name}`}
                  accessibilityState={{ selected: isConnected }}
                  onPress={() => { void (isConnected ? midi.disconnectBle() : midi.connectBle(device.id)); }}
                  testID={`midi-ble-device-${device.id}`}
                  style={({ pressed }) => [
                    styles.deviceButton,
                    {
                      borderColor: isConnected ? colors.secondary : colors.primary,
                      backgroundColor: isConnected ? `${colors.secondary}18` : `${colors.primary}18`,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.deviceButtonText, { color: isConnected ? colors.secondary : colors.primary }]}>
                    {isConnected ? 'CONNECTED' : 'CONNECT'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      {midi.bleDeviceName && midi.bleStatus !== 'connected' ? (
        <ActionButton
          label="RECONNECT LAST BLE DEVICE"
          secondary
          compact
          onPress={() => { void midi.reconnectBle(); }}
          testID="midi-reconnect-ble"
        />
      ) : null}

      {midi.usbReady ? (
        <View style={styles.deviceGroup}>
          <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>USB MIDI INPUTS</Text>
          {midi.usbInputs.length === 0 ? (
            <Text style={[styles.emptyState, { color: colors.mutedForeground }]}>No USB MIDI inputs detected.</Text>
          ) : midi.usbInputs.map((port) => {
            const selected = midi.selectedUsbInputId === port.id;
            return (
              <Pressable
                key={`input-${port.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${selected ? 'Listening to' : 'Listen to'} ${port.name}`}
                accessibilityState={{ selected }}
                onPress={() => midi.selectUsbInput(port.id)}
                testID={`midi-usb-input-${port.id}`}
                style={({ pressed }) => [
                  styles.portRow,
                  { borderColor: selected ? colors.secondary : colors.border, opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <Text style={[styles.portName, { color: colors.foreground }]} numberOfLines={1}>{port.name}</Text>
                <Text style={[styles.portAction, { color: selected ? colors.secondary : colors.mutedForeground }]}>
                  {selected ? 'LISTENING' : 'LISTEN'}
                </Text>
              </Pressable>
            );
          })}

          <Text style={[styles.groupLabel, { color: colors.mutedForeground, marginTop: 12 }]}>USB MIDI OUTPUTS</Text>
          {midi.usbOutputs.length === 0 ? (
            <Text style={[styles.emptyState, { color: colors.mutedForeground }]}>No USB MIDI outputs detected.</Text>
          ) : midi.usbOutputs.map((port) => {
            const selected = midi.selectedUsbOutputId === port.id && midi.activeTransport === 'usb';
            return (
              <Pressable
                key={`output-${port.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${selected ? 'Sending to' : 'Use'} ${port.name}`}
                accessibilityState={{ selected }}
                onPress={() => midi.selectUsbOutput(port.id)}
                testID={`midi-usb-output-${port.id}`}
                style={({ pressed }) => [
                  styles.portRow,
                  { borderColor: selected ? colors.primary : colors.border, opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <Text style={[styles.portName, { color: colors.foreground }]} numberOfLines={1}>{port.name}</Text>
                <Text style={[styles.portAction, { color: selected ? colors.primary : colors.mutedForeground }]}>
                  {selected ? 'SENDING' : 'USE OUTPUT'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {midi.lastError ? (
        <View style={styles.errorRow}>
          <StatusMessage tone="error">{midi.lastError}</StatusMessage>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss MIDI error"
            onPress={midi.clearError}
            hitSlop={8}
            testID="midi-clear-error"
          >
            <Text style={[styles.dismiss, { color: colors.mutedForeground }]}>DISMISS</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={[styles.footnote, { color: colors.mutedForeground }]}>
        {Platform.OS === 'web'
          ? 'Web MIDI and Web Bluetooth need a supported Chromium browser over HTTPS. Embedded previews may block hardware permissions.'
          : 'Phone hardware access requires a custom native build. Expo Go does not include USB MIDI or BLE modules.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  description: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  deviceGroup: { marginTop: 15, gap: 8 },
  groupLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1 },
  deviceRow: { minHeight: 54, borderWidth: 1, borderRadius: 8, padding: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  deviceText: { flex: 1, minWidth: 0, gap: 3 },
  deviceName: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  deviceMeta: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  deviceButton: { minHeight: 36, borderWidth: 1, borderRadius: 7, paddingHorizontal: 10, justifyContent: 'center' },
  deviceButtonText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.6 },
  emptyState: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  portRow: { minHeight: 43, borderWidth: 1, borderRadius: 7, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  portName: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11 },
  portAction: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.5 },
  errorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dismiss: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.6 },
  footnote: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15, marginTop: 14 },
});
