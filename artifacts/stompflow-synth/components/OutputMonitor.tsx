import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';
import { getAudioOutputMeter } from '@/lib/synth-audio';
import { useColors } from '@/hooks/useColors';

export function OutputMonitor() {
  const colors = useColors();
  const [frame, setFrame] = useState<ReturnType<typeof getAudioOutputMeter>>(null);

  useEffect(() => {
    const sample = () => {
      try {
        setFrame(getAudioOutputMeter());
      } catch {
        setFrame(null);
      }
    };
    sample();
    const timer = setInterval(sample, 50);
    return () => clearInterval(timer);
  }, []);

  const peak = frame?.peak ?? 0;
  const rmsDb = frame && frame.rms > 0 ? 20 * Math.log10(frame.rms) : -120;
  const points = (frame?.samples ?? Array.from({ length: 96 }, () => 0))
    .map((sample, index) => `${(index / 95) * 300},${40 - Math.max(-1, Math.min(1, sample)) * 34}`)
    .join(' ');

  return (
    <View style={[styles.container, { borderColor: colors.border, backgroundColor: colors.background }]} testID="audio-output-monitor">
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.foreground }]}>LIVE OUTPUT</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.status, { color: peak > 0.005 ? colors.secondary : colors.mutedForeground }]}>
          {frame ? peak > 0.005 ? 'SIGNAL' : 'IDLE' : 'AUDIO STARTS ON PLAY'}
        </Text>
      </View>
      <Svg width="100%" height={80} viewBox="0 0 300 80" preserveAspectRatio="none" accessibilityLabel="Live output waveform">
        <Line x1="0" y1="40" x2="300" y2="40" stroke={colors.border} strokeWidth="1" />
        <Polyline points={points} fill="none" stroke={colors.secondary} strokeWidth="2" />
      </Svg>
      <View style={styles.meterRow}>
        <Text style={[styles.meterLabel, { color: colors.mutedForeground }]}>OUTPUT PEAK</Text>
        <View style={[styles.meterTrack, { backgroundColor: colors.muted }]}>
          <View style={[styles.meterFill, { width: `${Math.min(100, peak * 100)}%`, backgroundColor: peak > 0.92 ? colors.destructive : colors.primary }]} />
        </View>
        <Text style={[styles.meterValue, { color: colors.foreground }]}>{Math.round(peak * 100)}%</Text>
      </View>
      <Text style={[styles.dbValue, { color: colors.mutedForeground }]}>RMS {rmsDb <= -100 ? '−∞' : `${rmsDb.toFixed(1)} dBFS`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderWidth: 1, borderRadius: 9, padding: 10, marginTop: 8 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1 },
  status: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.6 },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  meterLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 8, letterSpacing: 0.3 },
  meterTrack: { flex: 1, height: 8, borderRadius: 5, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 5 },
  meterValue: { width: 30, textAlign: 'right', fontFamily: 'Inter_700Bold', fontSize: 9 },
  dbValue: { alignSelf: 'flex-end', fontFamily: 'Inter_500Medium', fontSize: 9, marginTop: 4 },
});
