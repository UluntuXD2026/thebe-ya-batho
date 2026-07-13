import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Animated,
  Platform,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, Modal } from "react-native";
import * as Location from "expo-location";

import SOSScreen from "./SOSScreen";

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
  number: string; // SA emergency numbers
  silent?: boolean; // if true, skip the phone dialer redirect
}

const EMERGENCY_OPTIONS: EmergencyOption[] = [
  { id: "ambulance", label: "Call an ambulance", number: "10177" },
  { id: "police", label: "Call the Police", number: "10111" },
  { id: "fire", label: "Call Fire Fighter", number: "10111" },
  { id: "help", label: "Alert contacts for help", number: "", silent: true },
];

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
  const [resultVisible, setResultVisible] = useState(false);
  const [resultSuccess, setResultSuccess] = useState(true);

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

  const handleSelect = async (option: EmergencyOption) => {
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
    }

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

      if (!res.ok) throw new Error(`Server responded with ${res.status}`);

      await res.json();
      notifiedContacts = true;
    } catch (error) {
      console.error("Emergency alert error:", error);
    }

    setResultSuccess(notifiedContacts);
    setResultVisible(true);
    setSelectedId(null);

    if (!option.silent) {
      Linking.openURL(`tel:${option.number}`);
    }
  };

  const handleCancel = () => {
    onCancel?.();
  };

  useHardwareBack(
    useCallback(() => {
      if (showSOS) {
        setShowSOS(false);
        return true;
      }
      if (onCancel) {
        onCancel();
        return true;
      }
      return false;
    }, [showSOS, onCancel]),
  );

  if (showSOS) {
    <SOSScreen
      token={token}
      emergencyId={activeAlertId}
      onCancel={() => setShowSOS(false)}
    />;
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
      <Modal visible={resultVisible} transparent animationType="fade">
        <View style={resultStyles.backdrop}>
          <View style={resultStyles.card}>
            <Text style={resultStyles.title}>
              {resultSuccess ? "Contacts Alerted" : "Couldn't Reach Server"}
            </Text>
            <Text style={resultStyles.body}>
              {resultSuccess
                ? "Your emergency contacts have been notified."
                : "We couldn't reach the server, so your emergency contacts may not have been notified. Emergency services are still being called."}
            </Text>

            <TouchableOpacity
              style={resultStyles.btn}
              onPress={() => {
                setResultVisible(false);
                if (resultSuccess) {
                  setShowSOS(true);
                }
              }}
              activeOpacity={0.85}
            >
              <Text style={resultStyles.btnText}>OK</Text>
            </TouchableOpacity>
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
});
const resultStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 22,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.black,
    marginBottom: 8,
  },
  body: {
    fontSize: 14,
    color: COLORS.darkGray,
    marginBottom: 20,
    lineHeight: 20,
  },
  btn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  btnText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
