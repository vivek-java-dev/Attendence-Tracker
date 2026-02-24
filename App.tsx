import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const INPUTS_STORAGE_KEY = '@attendance_tracker_inputs_v1';

function App() {
  const [totalInput, setTotalInput] = useState('');
  const [presentInput, setPresentInput] = useState('');
  const [totalClasses, setTotalClasses] = useState(0);
  const [presentClasses, setPresentClasses] = useState(0);
  const [isTracking, setIsTracking] = useState(false);
  const [formError, setFormError] = useState('');
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const loadSavedState = async () => {
      try {
        const rawValue = await AsyncStorage.getItem(INPUTS_STORAGE_KEY);
        if (!rawValue) return;

        const saved = JSON.parse(rawValue) as {
          totalInput?: string;
          presentInput?: string;
          totalClasses?: number;
          presentClasses?: number;
          isTracking?: boolean;
        };

        const savedTotal =
          typeof saved.totalClasses === 'number' && Number.isFinite(saved.totalClasses)
            ? saved.totalClasses
            : 0;
        const savedPresent =
          typeof saved.presentClasses === 'number' && Number.isFinite(saved.presentClasses)
            ? saved.presentClasses
            : 0;

        setTotalClasses(savedTotal);
        setPresentClasses(savedPresent);

        // keep inputs synced even if old storage didn’t have input strings
        setTotalInput(
          typeof saved.totalInput === 'string' ? saved.totalInput : String(savedTotal),
        );
        setPresentInput(
          typeof saved.presentInput === 'string' ? saved.presentInput : String(savedPresent),
        );

        const canResume =
          savedTotal >= 0 && savedPresent >= 0 && savedPresent <= savedTotal && savedTotal > 0;

        // if old data has counts, resume tracker even if isTracking is missing/false
        setIsTracking(
          typeof saved.isTracking === 'boolean' ? (saved.isTracking || canResume) : canResume,
        );
      } catch (_error) {
        // ignore malformed storage
      } finally {
        setIsHydrated(true);
      }
    };

    loadSavedState();
  }, []);

  useEffect(() => {
    if (!isHydrated) return;

    const saveState = async () => {
      try {
        await AsyncStorage.setItem(
          INPUTS_STORAGE_KEY,
          JSON.stringify({
            totalInput,
            presentInput,
            totalClasses,
            presentClasses,
            isTracking,
          }),
        );
      } catch (_error) {
        // ignore storage write errors
      }
    };

    saveState();
  }, [isHydrated, totalInput, presentInput, totalClasses, presentClasses, isTracking]);

  const absentClasses = totalClasses - presentClasses;
  const percentage = useMemo(() => {
    if (totalClasses <= 0) return 0;
    return (presentClasses / totalClasses) * 100;
  }, [presentClasses, totalClasses]);

  const scenarioText = useMemo(() => {
    if (totalClasses === 0) return 'Add classes to start tracking.';
    const nextPresent = ((presentClasses + 1) / (totalClasses + 1)) * 100;
    const nextAbsent = (presentClasses / (totalClasses + 1)) * 100;
    return `Next class present: ${nextPresent.toFixed(2)}%\nNext class absent: ${nextAbsent.toFixed(2)}%`;
  }, [presentClasses, totalClasses]);

  const parseValue = (value: string) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  };

  const handleTotalInputChange = (value: string) => setTotalInput(value);
  const handlePresentInputChange = (value: string) => setPresentInput(value);

  const startTracking = () => {
    const parsedTotal = parseValue(totalInput.trim());
    const parsedPresent = parseValue(presentInput.trim());

    if (
      Number.isNaN(parsedTotal) ||
      Number.isNaN(parsedPresent) ||
      parsedTotal < 0 ||
      parsedPresent < 0
    ) {
      setFormError('Enter valid non-negative numbers.');
      return;
    }

    if (!Number.isInteger(parsedTotal) || !Number.isInteger(parsedPresent)) {
      setFormError('Please enter whole numbers only.');
      return;
    }

    if (parsedPresent > parsedTotal) {
      setFormError('Present classes cannot be more than total classes.');
      return;
    }

    setTotalClasses(parsedTotal);
    setPresentClasses(parsedPresent);
    setTotalInput(String(parsedTotal));
    setPresentInput(String(parsedPresent));
    setFormError('');
    setIsTracking(true);
  };

  const addPresent = () => {
    setTotalClasses(prev => prev + 1);
    setPresentClasses(prev => prev + 1);
  };

  const addAbsent = () => setTotalClasses(prev => prev + 1);

  const removePresent = () => {
    if (presentClasses <= 0 || totalClasses <= 0) return;
    setPresentClasses(prev => prev - 1);
    setTotalClasses(prev => prev - 1);
  };

  const removeAbsent = () => {
    if (absentClasses <= 0 || totalClasses <= 0) return;
    setTotalClasses(prev => prev - 1);
  };

  const resetTracker = () => {
    setIsTracking(false);
    setTotalInput(String(totalClasses));
    setPresentInput(String(presentClasses));
  };

  // prevent showing input screen before restore completes
  if (!isHydrated) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor="#050816" />
        <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ color: '#9db2d6' }}>Loading saved data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#050816" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!isTracking ? (
          <View style={styles.card}>
            <Text style={styles.title}>Attendance Predictor</Text>
            <Text style={styles.subtitle}>
              Enter your current data to calculate absentees and start simulation.
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Total classes held</Text>
              <TextInput
                value={totalInput}
                onChangeText={handleTotalInputChange}
                keyboardType="number-pad"
                placeholder="e.g. 42"
                placeholderTextColor="#6b7ca5"
                style={styles.input}
                maxLength={6}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Present classes</Text>
              <TextInput
                value={presentInput}
                onChangeText={handlePresentInputChange}
                keyboardType="number-pad"
                placeholder="e.g. 35"
                placeholderTextColor="#6b7ca5"
                style={styles.input}
                maxLength={6}
              />
            </View>

            {formError ? <Text style={styles.error}>{formError}</Text> : null}

            <Pressable style={styles.primaryButton} onPress={startTracking}>
              <Text style={styles.primaryButtonText}>Start Tracking</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.dashboardCard}>
            <Text style={styles.totalLabel}>Total Classes</Text>
            <Text style={styles.totalValue}>{totalClasses}</Text>

            <View style={styles.statRow}>
              <View style={styles.statPill}>
                <Text style={styles.statLabel}>Present</Text>
                <Text style={styles.statValue}>{presentClasses}</Text>
              </View>
              <View style={styles.statPill}>
                <Text style={styles.statLabel}>Absent</Text>
                <Text style={styles.statValue}>{absentClasses}</Text>
              </View>
            </View>

            <View style={styles.percentageWrap}>
              <Text style={styles.percentageValue}>{percentage.toFixed(2)}%</Text>
              <Text style={styles.percentageCaption}>Current attendance</Text>
            </View>

            <View style={styles.controlsRow}>
              <View style={styles.controlColumn}>
                <Pressable
                  style={[
                    styles.controlButton,
                    (presentClasses <= 0 || totalClasses <= 0) && styles.disabledButton,
                  ]}
                  onPress={removePresent}
                  disabled={presentClasses <= 0 || totalClasses <= 0}>
                  <Text style={styles.controlButtonText}>- Present</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.controlButton,
                    (absentClasses <= 0 || totalClasses <= 0) && styles.disabledButton,
                  ]}
                  onPress={removeAbsent}
                  disabled={absentClasses <= 0 || totalClasses <= 0}>
                  <Text style={styles.controlButtonText}>- Absent</Text>
                </Pressable>
              </View>

              <View style={styles.controlColumn}>
                <Pressable style={styles.controlButton} onPress={addPresent}>
                  <Text style={styles.controlButtonText}>+ Present</Text>
                </Pressable>
                <Pressable style={styles.controlButton} onPress={addAbsent}>
                  <Text style={styles.controlButtonText}>+ Absent</Text>
                </Pressable>
              </View>
            </View>

            <Text style={styles.scenarioText}>{scenarioText}</Text>

            <Pressable style={styles.secondaryButton} onPress={resetTracker}>
              <Text style={styles.secondaryButtonText}>Edit Initial Inputs</Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#050816',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  card: {
    backgroundColor: '#0f152b',
    borderRadius: 20,
    padding: 22,
    gap: 14,
    borderWidth: 1,
    borderColor: '#253056',
    shadowColor: '#22d3ee',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  dashboardCard: {
    backgroundColor: '#0f152b',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#253056',
    shadowColor: '#8b5cf6',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#e8eeff',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#9db2d6',
    textAlign: 'center',
    lineHeight: 20,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    color: '#bed2ff',
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#303f6f',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    color: '#eff4ff',
    fontSize: 16,
    backgroundColor: '#091026',
  },
  error: {
    color: '#fb7185',
    fontSize: 13,
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 6,
    backgroundColor: '#6366f1',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#f8faff',
    fontWeight: '700',
    fontSize: 15,
  },
  totalLabel: {
    color: '#67e8f9',
    fontSize: 15,
    fontWeight: '700',
  },
  totalValue: {
    color: '#f5f8ff',
    fontSize: 42,
    fontWeight: '800',
    marginTop: 2,
  },
  statRow: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 12,
  },
  statPill: {
    backgroundColor: '#091026',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
    minWidth: 125,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1f2d55',
  },
  statLabel: {
    color: '#8ea3c9',
    fontSize: 13,
    fontWeight: '500',
  },
  statValue: {
    color: '#f1f5ff',
    fontSize: 26,
    fontWeight: '700',
    marginTop: 2,
  },
  percentageWrap: {
    marginTop: 20,
    alignItems: 'center',
  },
  percentageValue: {
    color: '#22d3ee',
    fontSize: 44,
    fontWeight: '800',
  },
  percentageCaption: {
    color: '#acc0e4',
    marginTop: 2,
  },
  controlsRow: {
    marginTop: 22,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  controlColumn: {
    flex: 1,
    gap: 10,
  },
  controlButton: {
    backgroundColor: '#1f2c53',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a3b70',
  },
  disabledButton: {
    opacity: 0.4,
  },
  controlButtonText: {
    color: '#e4ecff',
    fontWeight: '700',
  },
  scenarioText: {
    marginTop: 18,
    color: '#aec3e7',
    textAlign: 'center',
    lineHeight: 20,
  },
  secondaryButton: {
    marginTop: 18,
    borderWidth: 1,
    borderColor: '#33467b',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#111a36',
  },
  secondaryButtonText: {
    color: '#cfe0ff',
    fontWeight: '600',
  },
});

export default App;
