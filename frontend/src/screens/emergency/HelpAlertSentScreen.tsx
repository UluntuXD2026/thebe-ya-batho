import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmergencyContact, getEmergencyContacts } from "@/lib/api";

const COLORS = {
  primary: "#E8573A",
  black: "#111111",
  darkGray: "#333333",
  mediumGray: "#777777",
  borderGray: "#E8E8E8",
  pageBg: "#FFFFFF",
  cardBg: "#FFFFFF",
  sentGreen: "#2E8B57",
};

const contactName = (contact: EmergencyContact) =>
  contact.appUser
    ? [contact.to?.firstName, contact.to?.lastName].filter(Boolean).join(" ") ||
      contact.to?.number ||
      contact.toNumber ||
      "Unknown"
    : contact.contactName || contact.toNumber || "Unknown";

const CALL_OPTIONS = [
  { label: "Call an Ambulance", number: "10177" },
  { label: "Call the Police", number: "10111" },
  { label: "Call Fire Fighter", number: "10111" },
];

interface Props {
  token?: string;
  emergencyId?: string | null;
  success?: boolean;
  onDone?: () => void;
}

const HelpAlertSentScreen: React.FC<Props> = ({
  token,
  emergencyId,
  success = true,
  onDone,
}) => {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [contactsLoaded, setContactsLoaded] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(true);

  useEffect(() => {
    if (!token) return;
    getEmergencyContacts(token)
      .then((c) => {
        setContacts(c);
        setContactsLoaded(true);
      })
      .catch(() => {
        setContacts([]);
        setContactsLoaded(true);
      });
  }, [token]);

  const variant: "success" | "error" | "warning" = !success
    ? "error"
    : contactsLoaded && contacts.length === 0
      ? "warning"
      : "success";

  const BANNER_CONTENT = {
    success: {
      icon: "✓",
      title: "Success!",
      subtitle: "Your help request has been sent to your emergency contacts.",
      bg: "#2ECC71",
      barBg: "#A8E8C4",
    },
    error: {
      icon: "✕",
      title: "Error!",
      subtitle:
        "We couldn't reach the server, so your emergency contacts may not have been notified.",
      bg: "#E74C3C",
      barBg: "#F5B7AF",
    },
    warning: {
      icon: "!",
      title: "Warning!",
      subtitle:
        "You don't have any emergency contacts yet, so no one was notified.",
      bg: "#F5A623",
      barBg: "#FBDDA6",
    },
  }[variant];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.pageBg} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {bannerVisible && (
          <View
            style={[bannerStyles.card, { backgroundColor: BANNER_CONTENT.bg }]}
          >
            <TouchableOpacity
              style={bannerStyles.closeBtn}
              onPress={() => setBannerVisible(false)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={bannerStyles.closeText}>×</Text>
            </TouchableOpacity>

            <View style={bannerStyles.row}>
              <View style={bannerStyles.iconCircle}>
                <Text
                  style={[bannerStyles.iconText, { color: BANNER_CONTENT.bg }]}
                >
                  {BANNER_CONTENT.icon}
                </Text>
              </View>
              <View style={bannerStyles.textCol}>
                <Text style={bannerStyles.bannerTitle}>
                  {BANNER_CONTENT.title}
                </Text>
                <Text style={bannerStyles.bannerSubtitle}>
                  {BANNER_CONTENT.subtitle}
                </Text>
              </View>
            </View>

            <View
              style={[
                bannerStyles.progressTrack,
                { backgroundColor: BANNER_CONTENT.barBg },
              ]}
            >
              <View
                style={[
                  bannerStyles.progressFill,
                  { backgroundColor: "#FFFFFF" },
                ]}
              />
            </View>
          </View>
        )}

        <View style={styles.contactList}>
          {contacts.map((contact) => (
            <View key={contact._id} style={styles.contactRow}>
              <View style={styles.avatar} />
              <Text style={styles.contactName}>{contactName(contact)}</Text>
              <View style={styles.sentPill}>
                <Text style={styles.sentText}>Sent ✓</Text>
              </View>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Call emergency services</Text>
        <View style={styles.callList}>
          {CALL_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.label}
              style={styles.callBtn}
              onPress={() => Linking.openURL(`tel:${option.number}`)}
              activeOpacity={0.8}
            >
              <Text style={styles.callBtnText}>{option.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.doneBtn}
          onPress={onDone}
          activeOpacity={0.8}
        >
          <Text style={styles.doneBtnText}>Cancel</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

export default HelpAlertSentScreen;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.pageBg },
  scroll: { padding: 24, paddingTop: 32, flexGrow: 1 },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: COLORS.black,
    textAlign: "center",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.mediumGray,
    textAlign: "center",
    marginBottom: 28,
  },
  contactList: { gap: 10, marginBottom: 28 },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderGray,
    backgroundColor: COLORS.cardBg,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EEE" },
  contactName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.black,
  },
  sentPill: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sentText: { color: "#FFF", fontSize: 12, fontWeight: "700" },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.black,
    textAlign: "center",
    marginBottom: 14,
  },
  callList: { gap: 12, marginBottom: 28 },
  callBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: "center",
  },
  callBtnText: { fontSize: 15, color: COLORS.darkGray, fontWeight: "500" },
  doneBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.borderGray,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  doneBtnText: { fontSize: 15, color: COLORS.darkGray, fontWeight: "600" },
});

const bannerStyles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 18,
    marginBottom: 28,
    overflow: "hidden",
  },
  closeBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 1,
  },
  closeText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 22,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingRight: 20,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  iconText: {
    fontSize: 16,
    fontWeight: "800",
  },
  textCol: { flex: 1 },
  bannerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  bannerSubtitle: {
    fontSize: 13,
    color: "#FFFFFF",
    lineHeight: 19,
    opacity: 0.95,
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    marginTop: 14,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    width: "35%",
    borderRadius: 2,
  },
});
