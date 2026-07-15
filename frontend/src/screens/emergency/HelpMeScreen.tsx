import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Animated,
  Platform,
  Modal,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";

import HelpAlertSentScreen from "./HelpAlertSentScreen"

import { useResponsive } from "@/constants/responsive";
import { useHardwareBack } from "@/hooks/useHardwareBack";

import { API_BASE_URL } from "@/lib/config";

const COLORS = {
  primary: "#E8573A",
  primaryDark: "#C94428",
  black: "#111111",
  darkGray: "#333333",
  borderGray: "#CCCCCC",
  pageBg: "#FFFFFF",
};

interface EmergencyOption {
  id: string;
  label: string;
}

const EMERGENCY_OPTIONS: EmergencyOption[] = [
  { id: "sickness", label: "Sickness" },
  { id: "crime", label: "Crime" },
  { id: "accident", label: "Accident" },
  { id: "violence", label: "Violence" },
  { id: "other", label: "Other" },
];

interface Props {
  onCancel?: () => void;
  token?: string;
}

const HelpMeScreen: React.FC<Props> = ({ onCancel, token }) => {
  const { isTablet } = useResponsive();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [otherModalVisible, setOtherModalVisible] = useState(false);
  const [otherDescription, setOtherDescription] = useState("");
  const [showAlertSent, setShowAlertSent] = useState(false);
  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const [alertSuccess, setAlertSuccess] = useState(true);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, tension: 60, useNativeDriver: true }),
    ]).start();
  }, []);

  const triggerAlert = async (type: string, description?: string) => {
    setSelectedId(type);

    let lat: number | undefined;
    let lng: number | undefined;

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        lat = location.coords.latitude;
        lng = location.coords.longitude;
      }
    } catch (error) {
      console.error("Location error:", error);
    }

    let succeeded = false
    try {
      const res = await fetch(`${API_BASE_URL}/emergency/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type,
          description,
          location: lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
        }),
      });

      if (!res.ok) throw new Error(`Server responded with ${res.status}`);

      const data = await res.json();
      setActiveAlertId(data.alertId ?? null);
      succeeded = true
    } catch (error) {
      console.error("Emergency alert error:", error);
    }

    setAlertSuccess(succeeded)
    setSelectedId(null);
    setShowAlertSent(true);
  };

  const handleSelect = (option: EmergencyOption) => {
    if (option.id === "other") {
      setOtherDescription("");
      setOtherModalVisible(true);
      return;
    }
    triggerAlert(option.id);
  };

  const handleSubmitOther = () => {
    if (!otherDescription.trim()) return;
    setOtherModalVisible(false);
    triggerAlert("other", otherDescription.trim());
  };

  const handleCancel = () => {
    onCancel?.();
  };

  useHardwareBack(
    useCallback(() => {
      if (showAlertSent) {
        setShowAlertSent(false);
        return true;
      }
      if (onCancel) {
        onCancel();
        return true;
      }
      return false;
    }, [showAlertSent, onCancel]),
  );

  if (showAlertSent) {
    return (
      <HelpAlertSentScreen
        token={token}
        emergencyId={activeAlertId}
        success={alertSuccess}
        onDone={() => onCancel?.()}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.pageBg} />

      <Animated.View
        style={[
          styles.inner,
          isTablet && styles.innerTablet,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        <Text style={styles.title}>Select your emergency</Text>

        <View style={styles.optionsBlock}>
          {EMERGENCY_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.id}
              style={styles.optionBtn}
              onPress={() => handleSelect(option)}
              activeOpacity={0.7}
              disabled={selectedId !== null}
            >
              {selectedId === option.id ? (
                <ActivityIndicator color={COLORS.primary} />
              ) : (
                <Text style={styles.optionText}>{option.label}</Text>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.spacer} />

        <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel} activeOpacity={0.85}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </Animated.View>

      <Modal visible={otherModalVisible} transparent animationType="fade">
        <View style={otherModalStyles.backdrop}>
          <View style={otherModalStyles.card}>
            <Text style={otherModalStyles.title}>Describe your emergency</Text>
            <TextInput
              style={otherModalStyles.input}
              placeholder="What's happening?"
              placeholderTextColor="#AAAAAA"
              value={otherDescription}
              onChangeText={setOtherDescription}
              multiline
              autoFocus
            />
            <View style={otherModalStyles.btnRow}>
              <TouchableOpacity
                style={otherModalStyles.cancelBtn}
                onPress={() => setOtherModalVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={otherModalStyles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  otherModalStyles.submitBtn,
                  !otherDescription.trim() && { opacity: 0.6 },
                ]}
                onPress={handleSubmitOther}
                disabled={!otherDescription.trim()}
                activeOpacity={0.8}
              >
                <Text style={otherModalStyles.submitText}>Send Alert</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default HelpMeScreen;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.pageBg },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: Platform.OS === "ios" ? 24 : 32,
  },
  innerTablet: { width: "100%", maxWidth: 480, alignSelf: "center" },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.black,
    textAlign: "center",
    marginBottom: 32,
  },
  optionsBlock: { gap: 16 },
  optionBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    borderRadius: 14,
    paddingVertical: 20,
    alignItems: "center",
    backgroundColor: COLORS.pageBg,
  },
  optionText: { fontSize: 16, color: COLORS.darkGray, fontWeight: "400" },
  spacer: { flex: 1 },
  cancelBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: "center",
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5,
  },
  cancelText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
});

const otherModalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: { width: "100%", backgroundColor: "#FFF", borderRadius: 20, padding: 22 },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.black, marginBottom: 14 },
  input: {
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.darkGray,
    minHeight: 80,
    textAlignVertical: "top",
    marginBottom: 16,
  },
  btnRow: { flexDirection: "row", gap: 10 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 50,
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    alignItems: "center",
  },
  cancelText: { fontSize: 14, fontWeight: "700", color: COLORS.darkGray },
  submitBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
    alignItems: "center",
  },
  submitText: { fontSize: 14, fontWeight: "700", color: "#FFF" },
});