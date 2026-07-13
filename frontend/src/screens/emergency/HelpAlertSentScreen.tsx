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
  onDone?: () => void;
}

const HelpAlertSentScreen: React.FC<Props> = ({ token, emergencyId, onDone }) => {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);

  useEffect(() => {
    if (!token) return;
    getEmergencyContacts(token)
      .then(setContacts)
      .catch(() => setContacts([]));
  }, [token]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.pageBg} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Help Alert Sent</Text>
        <Text style={styles.subtitle}>
          Your help request has been sent your emergency contacts
        </Text>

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

        <TouchableOpacity style={styles.doneBtn} onPress={onDone} activeOpacity={0.8}>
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
  title: { fontSize: 24, fontWeight: "700", color: COLORS.black, textAlign: "center", marginBottom: 6 },
  subtitle: { fontSize: 14, color: COLORS.mediumGray, textAlign: "center", marginBottom: 28 },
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
  contactName: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.black },
  sentPill: { backgroundColor: COLORS.primary, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  sentText: { color: "#FFF", fontSize: 12, fontWeight: "700" },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: COLORS.black, textAlign: "center", marginBottom: 14 },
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