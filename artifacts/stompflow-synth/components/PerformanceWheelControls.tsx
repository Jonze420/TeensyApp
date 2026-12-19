import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useMidi } from '@/contexts/MidiContext';
import { useStudio } from '@/contexts/StudioContext';
import { MIDI_CC_MAP, controllerToParameterValue, type MappedSynthParam } from '@/lib/midi-protocol';
import { setSynthAudioParameter, setSynthPitchBend, setSynthPitchBendRange } from '@/lib/synth-audio';

type ParameterTarget = Exclude<MappedSynthParam, 'osc1Wave' | 'osc2Wave' | 'osc2Interval' | 'osc2Detune' | 'oscMix' | 'noiseLevel' | 'filterEnvAmount' | 'filterAttack' | 'filterDecay' | 'filterSustain' | 'filterRelease' | 'ampAttack' | 'ampDecay' | 'ampSustain' | 'ampRelease' | 'mgFreq' | 'delayTime' | 'delayFeedback' | 'delayMix'>;
type WheelTarget = 'pitchBend' | ParameterTarget;

const pitchTargets: { key: WheelTarget; label: string }[] = [
  { key: 'pitchBend', label: 'Pitch bend' },
  { key: 'cutoff', label: 'Filter cutoff' },
  { key: 'resonance', label: 'Resonance' },
];

const modTargets: { key: ParameterTarget; label: string }[] = [
  { key: 'mgPitchDepth', label: 'LFO pitch depth' },
  { key: 'mgFilterDepth', label: 'LFO filter depth' },
  { key: 'cutoff', label: 'Filter cutoff' },
  { key: 'resonance', label: 'Resonance' },
];

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getTargetLabel(target: WheelTarget) {
  return [...pitchTargets, ...modTargets].find((entry) => entry.key === target)?.label ?? 'Pitch bend';
}

function WheelRail({
  label,
  value,
  max,
  color,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  color: string;
  onChange: (value: number) => void;
}) {
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const gestureStart = useRef({ value, y: 0 });
  valueRef.current = value;
  onChangeRef.current = onChange;

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (_event, gesture) => {
      gestureStart.current = { value: valueRef.current, y: gesture.y0 };
    },
    onPanResponderMove: (_event, gesture) => {
      const next = gestureStart.current.value - (gesture.dy * max) / 88;
      onChangeRef.current(Math.round(clamp(next, 0, max)));
    },
  }), [max]);

  const normalized = value / max;
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value }}
      accessibilityActions={[{ name: 'increment', label: `Increase ${label}` }, { name: 'decrement', label: `Decrease ${label}` }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + Math.max(1, Math.round(max / 32))));
        if (event.nativeEvent.actionName === 'decrement') onChange(Math.max(0, value - Math.max(1, Math.round(max / 32))));
      }}
      {...panResponder.panHandlers}
      style={[styles.railTouchTarget, { borderColor: `${color}55` }]}
      testID={`wheel-${label.toLowerCase().replaceAll(' ', '-')}`}
    >
      <View style={[styles.rail, { backgroundColor: `${color}24`, borderColor: `${color}66` }]} />
      <View
        style={[
          styles.railThumb,
          { bottom: `${normalized * 100}%`, backgroundColor: color, shadowColor: color },
        ]}
      />
    </View>
  );
}

function AssignmentMenu({
  label,
  target,
  options,
  open,
  onToggle,
  onSelect,
  colors,
}: {
  label: string;
  target: WheelTarget;
  options: { key: WheelTarget; label: string }[];
  open: boolean;
  onToggle: () => void;
  onSelect: (target: WheelTarget) => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.assignmentColumn}>
      <Text style={[styles.assignmentLabel, { color: colors.mutedForeground }]}>ASSIGN TO</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} assignment: ${getTargetLabel(target)}`}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.assignmentButton,
          { borderColor: colors.border, backgroundColor: colors.background, opacity: pressed ? 0.78 : 1 },
        ]}
      >
        <Text style={[styles.assignmentText, { color: colors.foreground }]} numberOfLines={1}>{getTargetLabel(target)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={15} color={colors.secondary} />
      </Pressable>
      {open ? (
        <View style={[styles.assignmentMenu, { borderColor: colors.border, backgroundColor: colors.card }]}>
          {options.map((option) => (
            <Pressable
              key={option.key}
              accessibilityRole="button"
              accessibilityLabel={`Assign ${label} to ${option.label}`}
              accessibilityState={{ selected: option.key === target }}
              onPress={() => onSelect(option.key)}
              style={({ pressed }) => [
                styles.assignmentOption,
                {
                  backgroundColor: option.key === target ? `${colors.primary}20` : 'transparent',
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[styles.assignmentOptionText, { color: option.key === target ? colors.primary : colors.foreground }]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function PerformanceWheelControls() {
  const colors = useColors();
  const midi = useMidi();
  const { setActivePatchParam } = useStudio();
  const { width } = useWindowDimensions();
  const [pitchTarget, setPitchTarget] = useState<WheelTarget>('pitchBend');
  const [modTarget, setModTarget] = useState<ParameterTarget>('mgPitchDepth');
  const [pitchValue, setPitchValue] = useState(8192);
  const [modValue, setModValue] = useState(0);
  const [bendRange, setBendRange] = useState(2);
  const [openAssignment, setOpenAssignment] = useState<'pitch' | 'mod' | null>(null);

  const sendBendRange = (range: number) => {
    setSynthPitchBendRange(range);
    if (!midi.activeTransport) return;
    const messages = [
      [0xb0, 101, 0], [0xb0, 100, 0], [0xb0, 6, range], [0xb0, 38, 0],
      [0xb0, 101, 127], [0xb0, 100, 127],
    ];
    void (async () => {
      for (const message of messages) await midi.sendMidiMessage(message);
    })();
  };

  useEffect(() => {
    sendBendRange(bendRange);
  }, [bendRange, midi.activeTransport, midi.sendMidiMessage]);

  useEffect(() => () => {
    setSynthPitchBend(8192);
    void midi.sendMidiMessage([0xe0, 0, 64]);
  }, [midi.sendMidiMessage]);

  const applyParameterTarget = (target: ParameterTarget, controllerValue: number) => {
    const mapping = Object.entries(MIDI_CC_MAP).find(([, entry]) => entry.key === target);
    if (!mapping) return;
    const mapped = controllerToParameterValue(Number(mapping[0]), controllerValue);
    if (!mapped) return;
    setActivePatchParam(mapped.key, mapped.value);
    setSynthAudioParameter(mapped.key, mapped.value);
    midi.sendParameter(mapped.key, mapped.value);
  };

  const changePitch = (nextValue: number) => {
    const value = Math.round(clamp(nextValue, 0, 16383));
    setPitchValue(value);
    if (pitchTarget === 'pitchBend') {
      setSynthPitchBend(value);
      void midi.sendMidiMessage([0xe0, value & 0x7f, (value >> 7) & 0x7f]);
      return;
    }
    applyParameterTarget(pitchTarget, Math.round((value / 16383) * 127));
  };

  const changeMod = (nextValue: number) => {
    const value = Math.round(clamp(nextValue, 0, 127));
    setModValue(value);
    applyParameterTarget(modTarget, value);
  };

  const selectPitchTarget = (target: WheelTarget) => {
    if (pitchTarget === 'pitchBend') {
      setSynthPitchBend(8192);
      void midi.sendMidiMessage([0xe0, 0, 64]);
    }
    setPitchTarget(target);
    setOpenAssignment(null);
  };

  const wheelDirection = width < 352 ? 'column' : 'row';
  return (
    <View>
      <View style={[styles.wheelGrid, { flexDirection: wheelDirection }]}>
        <View style={[styles.wheelCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={styles.wheelHeading}>
            <Text style={[styles.wheelTitle, { color: colors.foreground }]}>PITCH</Text>
            <Text style={[styles.wheelValue, { color: colors.destructive }]}>
              {pitchTarget === 'pitchBend'
                ? Math.abs(pitchValue - 8192) < 128
                  ? 'CENTER'
                  : `${(((pitchValue - 8192) / 8192) * bendRange).toFixed(1)} st`
                : `${Math.round((pitchValue / 16383) * 100)}%`}
            </Text>
          </View>
          <View style={styles.wheelBody}>
            <WheelRail
              label="Pitch wheel"
              value={pitchValue}
              max={16383}
              color={colors.destructive}
              onChange={changePitch}
            />
            <AssignmentMenu
              label="pitch wheel"
              target={pitchTarget}
              options={pitchTargets}
              open={openAssignment === 'pitch'}
              onToggle={() => setOpenAssignment(openAssignment === 'pitch' ? null : 'pitch')}
              onSelect={selectPitchTarget}
              colors={colors}
            />
          </View>
        </View>

        <View style={[styles.wheelCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={styles.wheelHeading}>
            <Text style={[styles.wheelTitle, { color: colors.foreground }]}>MOD</Text>
            <Text style={[styles.wheelValue, { color: colors.primary }]}>{Math.round((modValue / 127) * 100)}%</Text>
          </View>
          <View style={styles.wheelBody}>
            <WheelRail
              label="Modulation wheel"
              value={modValue}
              max={127}
              color={colors.primary}
              onChange={changeMod}
            />
            <AssignmentMenu
              label="modulation wheel"
              target={modTarget}
              options={modTargets}
              open={openAssignment === 'mod'}
              onToggle={() => setOpenAssignment(openAssignment === 'mod' ? null : 'mod')}
              onSelect={(target) => {
                setModTarget(target as ParameterTarget);
                setOpenAssignment(null);
              }}
              colors={colors}
            />
          </View>
        </View>
      </View>

      <View style={[styles.rangeRow, { borderTopColor: colors.border }]}>
        <View style={styles.rangeLabelRow}>
          <Text style={[styles.rangeLabel, { color: colors.mutedForeground }]}>PITCH RANGE</Text>
          <Text style={[styles.rangeValue, { color: colors.mutedForeground }]}>SEMITONES</Text>
        </View>
        <View style={styles.rangeOptions}>
          {[2, 7, 12].map((range) => (
            <Pressable
              key={range}
              accessibilityRole="button"
              accessibilityLabel={`Set pitch bend range to ${range} semitones`}
              accessibilityState={{ selected: bendRange === range }}
              onPress={() => setBendRange(range)}
              style={({ pressed }) => [
                styles.rangeOption,
                {
                  borderColor: bendRange === range ? colors.destructive : colors.border,
                  backgroundColor: bendRange === range ? `${colors.destructive}22` : colors.muted,
                  opacity: pressed ? 0.76 : 1,
                },
              ]}
            >
              <Text style={[styles.rangeOptionText, { color: bendRange === range ? colors.destructive : colors.foreground }]}>{range}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wheelGrid: { gap: 10 },
  wheelCard: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 14, padding: 10 },
  wheelHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  wheelTitle: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.5 },
  wheelValue: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.7 },
  wheelBody: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  railTouchTarget: { width: 36, height: 88, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rail: { width: 12, height: 68, borderWidth: 1, borderRadius: 6 },
  railThumb: { position: 'absolute', left: 3, right: 3, height: 7, borderRadius: 4, shadowOpacity: 0.45, shadowRadius: 7 },
  assignmentColumn: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center' },
  assignmentLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1, marginBottom: 5 },
  assignmentButton: { minHeight: 38, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 6 },
  assignmentText: { flex: 1, minWidth: 0, fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  assignmentMenu: { position: 'absolute', zIndex: 4, top: 59, left: 0, right: 0, borderWidth: 1, borderRadius: 9, padding: 4, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 14, elevation: 8 },
  assignmentOption: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 7, borderRadius: 6 },
  assignmentOptionText: { fontFamily: 'Inter_500Medium', fontSize: 10 },
  rangeRow: { marginTop: 10, paddingTop: 9, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rangeLabelRow: { gap: 3 },
  rangeLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.1 },
  rangeValue: { fontFamily: 'Inter_400Regular', fontSize: 8 },
  rangeOptions: { flexDirection: 'row', gap: 6 },
  rangeOption: { minWidth: 38, height: 30, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rangeOptionText: { fontFamily: 'Inter_700Bold', fontSize: 10 },
});
