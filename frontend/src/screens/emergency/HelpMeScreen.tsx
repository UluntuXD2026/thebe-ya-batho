import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Animated,
  Platform,
  Linking,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator } from "react-native";
import * as Location from "expo-location";

import SOSScreen from "./SOSScreen";

import { useResponsive } from "@/constants/responsive";
import { useHardwareBack } from "@/hooks/useHardwareBack";

import { API_BASE_URL } from "@/lib/config";
import { getEmergencyContacts } from "@/lib/api";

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

const OTHER_OPTION = EMERGENCY_OPTIONS[EMERGENCY_OPTIONS.length - 1];

// Opens the device's native SMS composer pre-filled with the message and
// recipients, so the user still has to tap send — there's no SMS gateway
// wired into the backend to send these automatically.
const openSmsComposer = (numbers: string[], message: string) => {
  const recipients = numbers.join(",");
  const separator = Platform.OS === "ios" ? "&" : "?";
  const url = `sms:${recipients}${separator}body=${encodeURIComponent(message)}`;
  Linking.openURL(url).catch(() => {
    alert("Couldn't open your messaging app.");
  });
};

// ── Main Component ────────────────────────────────────────────────────────────
interface Props {
  onCancel?: () => void;
  token?: string;
}

const HelpMeScreen: React.FC<Props> = ({ onCancel, token }) => {
  const { isTablet } = useResponsive();
  const [showSOS, setShowSOS] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const [otherModalVisible, setOtherModalVisible] = useState(false);
  const [otherText, setOtherText] = useState("");

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const sendEmergency = async (option: EmergencyOption, messageText: string) => {
    // Try to get a location fix, but never let a location failure block the
    // alert — reaching contacts matters more than having coordinates.
    setSelectedId(option.id);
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
      // No location available — we still proceed with texting contacts below.
    }

    // Log the alert on the backend (also fires an in-app notification to any
    // contacts who use the app). Best-effort: if it fails, the user still
    // needs their contacts texted, so we don't let this block that.
    let notifiedContacts = false;

    try {
      const res = await fetch(`${API_BASE_URL}/emergency/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type: option.id,
          location:
            lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server responded with ${res.status}`);
      }

      const responseData = await res.json();
      notifiedContacts = true;
      setActiveAlertId(responseData.alertId ?? null);
    } catch (error) {
      console.error("Emergency alert error:", error);
    }

    // Always try to text the contacts, regardless of whether the backend
    // call succeeded.
    try {
      const contacts = await getEmergencyContacts(token ?? "");
      const numbers = contacts
        .map((c) => c.to?.number)
        .filter((n): n is string => !!n);

      if (numbers.length === 0) {
        alert("No emergency contacts found. Add emergency contacts first.");
      } else {
        const fullMessage =
          lat !== undefined && lng !== undefined
            ? `${messageText} My location: https://maps.google.com/?q=${lat},${lng}`
            : messageText;
        openSmsComposer(numbers, fullMessage);
      }
    } catch (error) {
      console.error("Failed to load emergency contacts:", error);
      alert("Couldn't load your emergency contacts.");
    }

    setSelectedId(null);

    if (notifiedContacts) {
      setShowSOS(true);
    }
  };

  const handleSelect = (option: EmergencyOption) => {
    if (option.id === OTHER_OPTION.id) {
      setOtherText("");
      setOtherModalVisible(true);
      return;
    }
    sendEmergency(option, `Emergency: ${option.label}. I need help.`);
  };

  const handleSendOther = () => {
    const trimmed = otherText.trim();
    if (!trimmed) return;
    setOtherModalVisible(false);
    sendEmergency(OTHER_OPTION, `Emergency: ${trimmed}`);
  };

  const handleCancel = () => {
    onCancel?.();
  };

  useHardwareBack(
    useCallback(() => {
      if (otherModalVisible) {
        setOtherModalVisible(false);
        return true;
      }
      if (showSOS) {
        setShowSOS(false);
        return true;
      }
      if (onCancel) {
        onCancel();
        return true;
      }
      return false;
    }, [otherModalVisible, showSOS, onCancel]),
  );

  if (showSOS) {
    <SOSScreen
      token={token}
      emergencyId={activeAlertId}
      onCancel={() => setShowSOS(false)}
    />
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
        {/* ── Title ── */}
        <Text style={styles.title}>Select your emergency</Text>

        {/* ── Options ── */}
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

        {/* ── Spacer ── */}
        <View style={styles.spacer} />

        {/* ── Cancel ── */}
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={handleCancel}
          activeOpacity={0.85}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* ── "Other" emergency modal ── */}
      <Modal
        visible={otherModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setOtherModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Type your emergency</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Describe what's happening..."
              placeholderTextColor={COLORS.borderGray}
              value={otherText}
              onChangeText={setOtherText}
              multiline
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setOtherModalVisible(false)}
                activeOpacity={0.75}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalSendBtn,
                  !otherText.trim() && styles.modalSendBtnDisabled,
                ]}
                onPress={handleSendOther}
                activeOpacity={0.85}
                disabled={!otherText.trim()}
              >
                <Text style={styles.modalSendText}>Send</Text>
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
  safe: {
    flex: 1,
    backgroundColor: COLORS.pageBg,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: Platform.OS === "ios" ? 24 : 32,
  },
  // On tablets/web, cap the content width and center it so options don't
  // stretch edge-to-edge on very wide screens.
  innerTablet: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },

  // Title
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.black,
    textAlign: "center",
    marginBottom: 32,
  },

  // Options
  optionsBlock: {
    gap: 16,
  },
  optionBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    borderRadius: 14,
    paddingVertical: 20,
    alignItems: "center",
    backgroundColor: COLORS.pageBg,
  },
  optionText: {
    fontSize: 16,
    color: COLORS.darkGray,
    fontWeight: "400",
  },

  spacer: { flex: 1 },

  // Cancel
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
  cancelText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  // "Other" modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: COLORS.pageBg,
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.black,
    marginBottom: 14,
    textAlign: "center",
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    borderRadius: 12,
    padding: 14,
    minHeight: 100,
    fontSize: 15,
    color: COLORS.darkGray,
    textAlignVertical: "top",
    marginBottom: 18,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalCancelText: {
    color: COLORS.darkGray,
    fontSize: 15,
    fontWeight: "600",
  },
  modalSendBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalSendBtnDisabled: {
    opacity: 0.5,
  },
  modalSendText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
