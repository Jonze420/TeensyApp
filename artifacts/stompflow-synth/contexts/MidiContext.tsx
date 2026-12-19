import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, type EventSubscription } from 'react-native';
import type { MIDIAccess } from 'react-native-midi-api';
import { useStudio } from '@/contexts/StudioContext';
import { loadNativeBleManager } from '@/lib/midi-ble';
import { setSynthAudioParameter, setSynthPitchBend, startSynthNote, stopSynthNote } from '@/lib/synth-audio';
import {
  BLE_MIDI_CHARACTERISTIC_UUID,
  BLE_MIDI_SERVICE_UUID,
  controllerToParameterValue,
  decodeBleMidiPacket,
  encodeBleMidiPacket,
  MIDI_CC_MAP,
  type MappedSynthParam,
  parameterToControllerValue,
} from '@/lib/midi-protocol';

type MidiTransport = 'ble' | 'usb' | null;
type BleStatus = 'idle' | 'scanning' | 'connecting' | 'connected' | 'reconnecting' | 'error';
type MidiPortSummary = { id: string; name: string };
type BleDeviceSummary = { id: string; name: string; rssi?: number };
type MidiListener = (message: number[]) => void;

type BluetoothCharacteristic = {
  value?: DataView;
  oncharacteristicvaluechanged?: ((event: { target: BluetoothCharacteristic }) => void) | null;
  startNotifications: () => Promise<BluetoothCharacteristic>;
  addEventListener: (name: 'characteristicvaluechanged', listener: (event: { target: BluetoothCharacteristic }) => void) => void;
  writeValueWithoutResponse?: (value: Uint8Array) => Promise<void>;
  writeValue?: (value: Uint8Array) => Promise<void>;
};

type BluetoothDevice = {
  id: string;
  name?: string | null;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryService: (uuid: string) => Promise<{
        getCharacteristic: (uuid: string) => Promise<BluetoothCharacteristic>;
      }>;
    }>;
    disconnect: () => void;
  };
  addEventListener: (name: 'gattserverdisconnected', listener: () => void) => void;
  ongattserverdisconnected?: (() => void) | null;
};

type MidiBrowserNavigator = Navigator & {
  bluetooth?: {
    requestDevice: (options: { filters: { services: string[] }[] }) => Promise<BluetoothDevice>;
  };
};

type MidiContextValue = {
  bleStatus: BleStatus;
  bleDevices: BleDeviceSummary[];
  bleDeviceName: string | null;
  connectedBleId: string | null;
  usbReady: boolean;
  usbInputs: MidiPortSummary[];
  usbOutputs: MidiPortSummary[];
  selectedUsbInputId: string | null;
  selectedUsbOutputId: string | null;
  activeTransport: MidiTransport;
  lastError: string | null;
  isConnected: boolean;
  scanBle: () => Promise<void>;
  connectBle: (deviceId: string) => Promise<void>;
  reconnectBle: () => Promise<void>;
  disconnectBle: () => Promise<void>;
  connectUsb: () => Promise<void>;
  selectUsbInput: (id: string) => void;
  selectUsbOutput: (id: string) => void;
  sendMidiMessage: (message: number[]) => Promise<void>;
  sendParameter: (key: MappedSynthParam, value: number) => void;
  sendPatchParameters: (params: Record<string, number>) => void;
  startMidiClock: () => void;
  stopMidiClock: (sendStop?: boolean) => void;
  subscribeToMessages: (listener: MidiListener) => () => void;
  clearError: () => void;
};

const MidiContext = createContext<MidiContextValue | null>(null);
const BLE_RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 16000];

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message.slice(0, 180);
  if (typeof error === 'string') return error.slice(0, 180);
  return 'The MIDI device could not be opened. Check its power, permissions, and connection.';
}

export function MidiProvider({ children }: { children: React.ReactNode }) {
  const { state, setActivePatchParam } = useStudio();
  const studioStateRef = useRef(state);
  studioStateRef.current = state;

  const [bleStatus, setBleStatus] = useState<BleStatus>('idle');
  const [bleDevices, setBleDevices] = useState<BleDeviceSummary[]>([]);
  const [bleDeviceName, setBleDeviceName] = useState<string | null>(null);
  const [connectedBleId, setConnectedBleId] = useState<string | null>(null);
  const [usbReady, setUsbReady] = useState(false);
  const [usbInputs, setUsbInputs] = useState<MidiPortSummary[]>([]);
  const [usbOutputs, setUsbOutputs] = useState<MidiPortSummary[]>([]);
  const [selectedUsbInputId, setSelectedUsbInputId] = useState<string | null>(null);
  const [selectedUsbOutputId, setSelectedUsbOutputId] = useState<string | null>(null);
  const [activeTransport, setActiveTransport] = useState<MidiTransport>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const accessRef = useRef<MIDIAccess | null>(null);
  const selectedUsbInputIdRef = useRef<string | null>(null);
  const selectedUsbOutputIdRef = useRef<string | null>(null);
  const activeTransportRef = useRef<MidiTransport>(null);
  const managerRef = useRef<typeof import('react-native-ble-manager').default | null>(null);
  const bleSubscriptionsRef = useRef<EventSubscription[]>([]);
  const bleDevicesRef = useRef(new Map<string, BleDeviceSummary>());
  const preferredBleIdRef = useRef<string | null>(null);
  const preferredBleNameRef = useRef<string | null>(null);
  const activeBleIdRef = useRef<string | null>(null);
  const webDeviceRef = useRef<BluetoothDevice | null>(null);
  const webCharacteristicRef = useRef<BluetoothCharacteristic | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const manualDisconnectRef = useRef(false);
  const clockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listenersRef = useRef(new Set<MidiListener>());
  const activeNotesRef = useRef(new Set<string>());
  const connectBleRef = useRef<((deviceId: string) => Promise<void>) | null>(null);

  const setTransport = useCallback((transport: MidiTransport) => {
    activeTransportRef.current = transport;
    setActiveTransport(transport);
  }, []);

  const dispatchMessages = useCallback((messages: number[][]) => {
    for (const message of messages) {
      if (message.length === 0) continue;
      for (const listener of listenersRef.current) listener(message);

      const status = message[0] & 0xf0;
      const channel = message[0] & 0x0f;
      const note = message[1];
      const velocity = message[2] ?? 0;
      const patch = studioStateRef.current.activePatch;
      if ((status === 0x90 && velocity > 0) && note !== undefined) {
        const noteId = `${channel}:${note}`;
        if (startSynthNote(note, patch.params, velocity / 127)) activeNotesRef.current.add(noteId);
      } else if ((status === 0x80 || status === 0x90) && note !== undefined) {
        const noteId = `${channel}:${note}`;
        if (activeNotesRef.current.delete(noteId)) stopSynthNote(note);
      } else if (status === 0xb0 && note !== undefined && velocity !== undefined) {
        const mapped = controllerToParameterValue(note, velocity);
        if (mapped) {
          setActivePatchParam(mapped.key, mapped.value);
          setSynthAudioParameter(mapped.key, mapped.value);
        }
      } else if (status === 0xe0 && note !== undefined && velocity !== undefined) {
        setSynthPitchBend((velocity << 7) | note);
      }
    }
  }, [setActivePatchParam]);

  const dispatchRawMidi = useCallback((message: ArrayLike<number>, isBlePacket = false) => {
    const bytes = Array.from(message);
    dispatchMessages(isBlePacket ? decodeBleMidiPacket(bytes) : [bytes]);
  }, [dispatchMessages]);

  const attachUsbInput = useCallback((access: MIDIAccess, preferredId: string | null) => {
    const inputs = Array.from(access.inputs.values());
    const chosenId = inputs.some((input) => input.id === preferredId) ? preferredId : inputs[0]?.id ?? null;
    selectedUsbInputIdRef.current = chosenId;
    setSelectedUsbInputId(chosenId);
    for (const input of inputs) {
      input.onmidimessage = input.id === chosenId
        ? (event) => dispatchRawMidi(event.data)
        : null;
    }
  }, [dispatchRawMidi]);

  const refreshUsbPorts = useCallback((access: MIDIAccess) => {
    const inputs = Array.from(access.inputs.values());
    const outputs = Array.from(access.outputs.values());
    setUsbInputs(inputs.map((port) => ({ id: port.id, name: port.name || 'MIDI input' })));
    setUsbOutputs(outputs.map((port) => ({ id: port.id, name: port.name || 'MIDI output' })));
    attachUsbInput(access, selectedUsbInputIdRef.current);

    const chosenOutputId = outputs.some((output) => output.id === selectedUsbOutputIdRef.current)
      ? selectedUsbOutputIdRef.current
      : outputs[0]?.id ?? null;
    selectedUsbOutputIdRef.current = chosenOutputId;
    setSelectedUsbOutputId(chosenOutputId);
    if (chosenOutputId && activeTransportRef.current === 'usb') setTransport('usb');
    if (!chosenOutputId && activeTransportRef.current === 'usb') setTransport(null);
  }, [attachUsbInput, setTransport]);

  const connectUsb = useCallback(async () => {
    setLastError(null);
    try {
      const midiApi = await import('react-native-midi-api');
      const access = accessRef.current ?? await midiApi.requestMIDIAccess({ sysex: false });
      accessRef.current = access;
      access.onstatechange = () => refreshUsbPorts(access);
      setUsbReady(true);
      refreshUsbPorts(access);
      if (access.outputs.size > 0) setTransport('usb');
      else if (access.inputs.size > 0) setLastError('MIDI input is ready, but no USB MIDI output port was found.');
    } catch (error) {
      setUsbReady(false);
      setLastError(
        Platform.OS !== 'web'
          ? 'USB MIDI requires a custom native build. Expo Go does not include the USB MIDI module.'
          : `USB MIDI access failed: ${errorMessage(error)}`,
      );
    }
  }, [refreshUsbPorts, setTransport]);

  const selectUsbInput = useCallback((id: string) => {
    const access = accessRef.current;
    if (!access || !access.inputs.has(id)) return;
    selectedUsbInputIdRef.current = id;
    setSelectedUsbInputId(id);
    attachUsbInput(access, id);
  }, [attachUsbInput]);

  const selectUsbOutput = useCallback((id: string) => {
    const access = accessRef.current;
    if (!access || !access.outputs.has(id)) return;
    selectedUsbOutputIdRef.current = id;
    setSelectedUsbOutputId(id);
    setTransport('usb');
    setLastError(null);
  }, [setTransport]);

  const setupNativeBle = useCallback(async () => {
    if (Platform.OS === 'web') throw new Error('Native BLE is not used by the browser transport.');
    if (managerRef.current) return managerRef.current;
    const module = await loadNativeBleManager();
    const manager = module.default;
    managerRef.current = manager;
    await manager.start({ showAlert: false, logLevel: 'none' });
    if (bleSubscriptionsRef.current.length === 0) {
      bleSubscriptionsRef.current = [
        manager.onDiscoverPeripheral((peripheral) => {
          const device = {
            id: peripheral.id,
            name: peripheral.name || peripheral.advertising?.localName || 'BLE-MIDI device',
            rssi: peripheral.rssi,
          };
          bleDevicesRef.current.set(device.id, device);
          setBleDevices(Array.from(bleDevicesRef.current.values()));
        }),
        manager.onStopScan(() => {
          setBleStatus((current) => current === 'scanning' ? 'idle' : current);
        }),
        manager.onDidUpdateValueForCharacteristic((event) => {
          if (
            event.peripheral === activeBleIdRef.current
            && event.characteristic.toLowerCase() === BLE_MIDI_CHARACTERISTIC_UUID
          ) {
            dispatchRawMidi(event.value, true);
          }
        }),
        manager.onDisconnectPeripheral(({ peripheral }) => {
          if (peripheral !== activeBleIdRef.current) return;
          activeBleIdRef.current = null;
          setConnectedBleId(null);
          setTransport(null);
          if (manualDisconnectRef.current || !preferredBleIdRef.current) {
            setBleStatus('idle');
            return;
          }
          setBleStatus('reconnecting');
          if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
          const attemptReconnect = () => {
            const attempt = reconnectAttemptRef.current;
            if (attempt >= BLE_RECONNECT_DELAYS.length || manualDisconnectRef.current) {
              setBleStatus('error');
              setLastError('BLE-MIDI disconnected. Select Reconnect to try again.');
              return;
            }
            reconnectTimerRef.current = setTimeout(() => {
              reconnectAttemptRef.current += 1;
              void connectNativeBleRef.current?.(preferredBleIdRef.current!, preferredBleNameRef.current || 'BLE-MIDI device')
                .catch(() => {
                  setBleStatus('reconnecting');
                  attemptReconnect();
                });
            }, BLE_RECONNECT_DELAYS[attempt]);
          };
          attemptReconnect();
        }),
      ];
    }
    return manager;
  }, [dispatchRawMidi, setTransport]);

  const connectNativeBleRef = useRef<((deviceId: string, name: string) => Promise<void>) | null>(null);
  const connectNativeBle = useCallback(async (deviceId: string, name: string) => {
    const manager = await setupNativeBle();
    setBleStatus('connecting');
    setLastError(null);
    manualDisconnectRef.current = false;
    preferredBleIdRef.current = deviceId;
    preferredBleNameRef.current = name;
    try {
      await manager.connect(deviceId);
      const peripheral = await manager.retrieveServices(deviceId, [BLE_MIDI_SERVICE_UUID]);
      const characteristic = peripheral.characteristics?.find((item) =>
        item.characteristic.toLowerCase() === BLE_MIDI_CHARACTERISTIC_UUID,
      );
      if (!characteristic) throw new Error('This device does not expose the standard BLE-MIDI characteristic.');
      await manager.startNotification(deviceId, BLE_MIDI_SERVICE_UUID, BLE_MIDI_CHARACTERISTIC_UUID);
      activeBleIdRef.current = deviceId;
      setConnectedBleId(deviceId);
      reconnectAttemptRef.current = 0;
      setBleDeviceName(name);
      setBleStatus('connected');
      setTransport('ble');
    } catch (error) {
      await manager.disconnect(deviceId, true).catch(() => undefined);
      throw error;
    }
  }, [setTransport, setupNativeBle]);
  connectNativeBleRef.current = connectNativeBle;

  const connectBle = useCallback(async (deviceId: string) => {
    setLastError(null);
    if (Platform.OS === 'web') {
      const device = webDeviceRef.current;
      if (!device || device.id !== deviceId) {
        setLastError('Choose a BLE-MIDI device from the browser picker first.');
        return;
      }
      try {
        setBleStatus('connecting');
        manualDisconnectRef.current = false;
        const server = await device.gatt?.connect();
        if (!server) throw new Error('Bluetooth GATT is unavailable for this device.');
        const service = await server.getPrimaryService(BLE_MIDI_SERVICE_UUID);
        const characteristic = await service.getCharacteristic(BLE_MIDI_CHARACTERISTIC_UUID);
        await characteristic.startNotifications();
        characteristic.oncharacteristicvaluechanged = (event) => {
          const value = event.target.value;
          if (value) dispatchRawMidi(new Uint8Array(value.buffer, value.byteOffset, value.byteLength), true);
        };
        webCharacteristicRef.current = characteristic;
        device.ongattserverdisconnected = () => {
          webCharacteristicRef.current = null;
          setTransport(null);
          if (!manualDisconnectRef.current) {
            setBleStatus('reconnecting');
            reconnectTimerRef.current = setTimeout(() => {
              void connectBleRef.current?.(device.id);
            }, 1000);
          } else {
            setBleStatus('idle');
          }
        };
        activeBleIdRef.current = device.id;
        setConnectedBleId(device.id);
        preferredBleIdRef.current = device.id;
        preferredBleNameRef.current = device.name || 'BLE-MIDI device';
        setBleDeviceName(preferredBleNameRef.current);
        setBleStatus('connected');
        setTransport('ble');
      } catch (error) {
        if (device.gatt?.connected) device.gatt.disconnect();
        setConnectedBleId(null);
        setBleStatus('error');
        setLastError(`BLE-MIDI connection failed: ${errorMessage(error)}`);
      }
      return;
    }

    try {
      const device = bleDevicesRef.current.get(deviceId);
      await connectNativeBle(deviceId, device?.name || 'BLE-MIDI device');
    } catch (error) {
      activeBleIdRef.current = null;
      setConnectedBleId(null);
      setBleStatus('error');
      setTransport(null);
      setLastError(`BLE-MIDI connection failed: ${errorMessage(error)}`);
    }
  }, [connectNativeBle, dispatchRawMidi, setTransport]);
  connectBleRef.current = connectBle;

  const scanBle = useCallback(async () => {
    setLastError(null);
    if (Platform.OS === 'web') {
      const bluetooth = typeof navigator === 'undefined'
        ? undefined
        : (navigator as MidiBrowserNavigator).bluetooth;
      if (!bluetooth) {
        setBleStatus('error');
        setLastError('Web Bluetooth is unavailable. Use a supported Chromium browser over HTTPS, or build the native app.');
        return;
      }
      try {
        setBleStatus('connecting');
        const device = await bluetooth.requestDevice({ filters: [{ services: [BLE_MIDI_SERVICE_UUID] }] });
        webDeviceRef.current = device;
        const summary = { id: device.id, name: device.name || 'BLE-MIDI device' };
        bleDevicesRef.current.set(summary.id, summary);
        setBleDevices(Array.from(bleDevicesRef.current.values()));
        await connectBle(summary.id);
      } catch (error) {
        setBleStatus('idle');
        if (error instanceof Error && error.name === 'NotFoundError') return;
        setLastError(`BLE-MIDI scan failed: ${errorMessage(error)}`);
      }
      return;
    }

    try {
      const manager = await setupNativeBle();
      bleDevicesRef.current.clear();
      setBleDevices([]);
      setBleStatus('scanning');
      await manager.scan({ serviceUUIDs: [BLE_MIDI_SERVICE_UUID], seconds: 8, allowDuplicates: false });
      setTimeout(() => setBleStatus((current) => current === 'scanning' ? 'idle' : current), 9000);
    } catch (error) {
      setBleStatus('error');
      setLastError(
        `BLE-MIDI setup failed: ${errorMessage(error)}. Native BLE requires a custom build; Expo Go does not include the Bluetooth module.`,
      );
    }
  }, [connectBle, setupNativeBle]);

  const reconnectBle = useCallback(async () => {
    const id = preferredBleIdRef.current;
    if (!id) {
      setLastError('Scan for a BLE-MIDI device before reconnecting.');
      return;
    }
    if (Platform.OS === 'web') {
      await connectBle(id);
      return;
    }
    try {
      reconnectAttemptRef.current = 0;
      await connectNativeBle(id, preferredBleNameRef.current || 'BLE-MIDI device');
    } catch (error) {
      setBleStatus('error');
      setLastError(`BLE-MIDI reconnect failed: ${errorMessage(error)}`);
    }
  }, [connectBle, connectNativeBle]);

  const disconnectBle = useCallback(async () => {
    manualDisconnectRef.current = true;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    const id = activeBleIdRef.current;
    activeBleIdRef.current = null;
    setConnectedBleId(null);
    setTransport(null);
    setBleStatus('idle');
    if (Platform.OS === 'web') {
      if (webDeviceRef.current?.gatt?.connected) webDeviceRef.current.gatt.disconnect();
      webCharacteristicRef.current = null;
      return;
    }
    if (id && managerRef.current) {
      await managerRef.current.stopNotification(id, BLE_MIDI_SERVICE_UUID, BLE_MIDI_CHARACTERISTIC_UUID).catch(() => undefined);
      await managerRef.current.disconnect(id, true).catch(() => undefined);
    }
  }, [setTransport]);

  const sendMidiMessage = useCallback(async (message: number[]) => {
    const transport = activeTransportRef.current;
    if (!transport) return;
    try {
      if (transport === 'usb') {
        const output = accessRef.current?.outputs.get(selectedUsbOutputIdRef.current || '');
        if (!output) {
          setTransport(null);
          return;
        }
        output.send(message);
        return;
      }
      const packet = encodeBleMidiPacket(message);
      if (Platform.OS === 'web') {
        const characteristic = webCharacteristicRef.current;
        if (!characteristic) return;
        if (characteristic.writeValueWithoutResponse) {
          await characteristic.writeValueWithoutResponse(new Uint8Array(packet));
        } else if (characteristic.writeValue) {
          await characteristic.writeValue(new Uint8Array(packet));
        } else {
          throw new Error('The browser does not support writing to this BLE-MIDI characteristic.');
        }
        return;
      }
      const id = activeBleIdRef.current;
      const manager = managerRef.current;
      if (id && manager) {
        await manager.writeWithoutResponse(
          id,
          BLE_MIDI_SERVICE_UUID,
          BLE_MIDI_CHARACTERISTIC_UUID,
          packet,
          20,
          1,
        );
      }
    } catch (error) {
      setLastError(`MIDI send failed: ${errorMessage(error)}`);
    }
  }, [setTransport]);

  const sendParameter = useCallback((key: MappedSynthParam, value: number) => {
    const mapping = Object.entries(MIDI_CC_MAP).find(([, entry]) => entry.key === key);
    if (!mapping) return;
    const controller = Number(mapping[0]);
    const controllerValue = parameterToControllerValue(controller, value);
    if (controllerValue !== null) void sendMidiMessage([0xb0, controller, controllerValue]);
  }, [sendMidiMessage]);

  const sendPatchParameters = useCallback((params: Record<string, number>) => {
    for (const [, mapping] of Object.entries(MIDI_CC_MAP)) {
      const value = params[mapping.key];
      const controller = Number(Object.entries(MIDI_CC_MAP).find(([, candidate]) => candidate.key === mapping.key)?.[0]);
      const controllerValue = parameterToControllerValue(controller, value);
      if (controllerValue !== null) void sendMidiMessage([0xb0, controller, controllerValue]);
    }
  }, [sendMidiMessage]);

  const startMidiClock = useCallback(() => {
    if (clockTimerRef.current) clearTimeout(clockTimerRef.current);
    void sendMidiMessage([0xfa]);
    let nextPulseAt = performance.now();
    const tick = () => {
      void sendMidiMessage([0xf8]);
      nextPulseAt += 60000 / (studioStateRef.current.bpm * 24);
      clockTimerRef.current = setTimeout(tick, Math.max(0, nextPulseAt - performance.now()));
    };
    tick();
  }, [sendMidiMessage]);

  const stopMidiClock = useCallback((sendStop = true) => {
    if (clockTimerRef.current) {
      clearTimeout(clockTimerRef.current);
      clockTimerRef.current = null;
    }
    if (sendStop) void sendMidiMessage([0xfc]);
  }, [sendMidiMessage]);

  const subscribeToMessages = useCallback((listener: MidiListener) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const clearError = useCallback(() => setLastError(null), []);

  useEffect(() => () => {
    if (clockTimerRef.current) clearTimeout(clockTimerRef.current);
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    for (const subscription of bleSubscriptionsRef.current) subscription.remove();
    for (const input of accessRef.current?.inputs.values() ?? []) input.onmidimessage = null;
  }, []);

  const value = useMemo<MidiContextValue>(() => ({
    bleStatus,
    bleDevices,
    bleDeviceName,
    connectedBleId,
    usbReady,
    usbInputs,
    usbOutputs,
    selectedUsbInputId,
    selectedUsbOutputId,
    activeTransport,
    lastError,
    isConnected: activeTransport !== null,
    scanBle,
    connectBle,
    reconnectBle,
    disconnectBle,
    connectUsb,
    selectUsbInput,
    selectUsbOutput,
    sendMidiMessage,
    sendParameter,
    sendPatchParameters,
    startMidiClock,
    stopMidiClock,
    subscribeToMessages,
    clearError,
  }), [
    bleStatus, bleDevices, bleDeviceName, connectedBleId, usbReady, usbInputs, usbOutputs,
    selectedUsbInputId, selectedUsbOutputId, activeTransport, lastError,
    scanBle, connectBle, reconnectBle, disconnectBle, connectUsb,
    selectUsbInput, selectUsbOutput, sendMidiMessage, sendParameter,
    sendPatchParameters, startMidiClock, stopMidiClock, subscribeToMessages, clearError,
  ]);

  return <MidiContext.Provider value={value}>{children}</MidiContext.Provider>;
}

export function useMidi() {
  const context = useContext(MidiContext);
  if (!context) throw new Error('useMidi must be used inside MidiProvider.');
  return context;
}
