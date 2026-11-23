import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { format } from "date-fns";


import Card from "@/components/Card";
import { colors, spacing, radius } from "@/theme";
import { categorizeByKeyword, DEFAULT_CATEGORIES } from "@/utils/categorize";
import { createTransaction, fetchCategories, classifyRemote } from "@/services/api";

export default function AddTransactionScreen() {
  const navigation = useNavigation();

  const [type, setType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [manualCategory, setManualCategory] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [when, setWhen] = useState(new Date());
  const [androidPicker, setAndroidPicker] = useState<"date" | "time" | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mlSuggestion, setMlSuggestion] = useState<string | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);

  useEffect(() => {
    fetchCategories()
        .then((data: { name: string }[]) => setCustomCategories(data.map((c) => c.name)))
        .catch(() => {});
  }, []);
  useEffect(() => {
    setMlSuggestion(null);
    const name = merchantName.trim();
    if (!name || categorizeByKeyword(name) !== "Uncategorized") {
      setIsClassifying(false);
      return;
    }

    let cancelled = false;
    setIsClassifying(true);
    const timer = setTimeout(async () => {
      try {
        const result = await classifyRemote(name, DEFAULT_CATEGORIES);
        if (!cancelled) setMlSuggestion(result.category);
      } catch {
        // classifier unavailable: stays "Uncategorized"
      } finally {
        if (!cancelled) setIsClassifying(false);
      }
    }, 600);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [merchantName]);

  // Keyword suggestion follows the merchant name until the user picks manually.
  const keywordSuggestion = merchantName.trim() ? categorizeByKeyword(merchantName) : null;
  const suggested =
      keywordSuggestion === "Uncategorized"
          ? mlSuggestion ?? "Uncategorized"
          : keywordSuggestion;
  const category = manualCategory ?? suggested ?? "Uncategorized";
  const options = Array.from(
      new Set([...(suggested ? [suggested] : []), ...customCategories, "Uncategorized"])
  );

  const handleSave = async () => {
    setErrorMessage(null);
    const parsedAmount = parseFloat(amount);
    if (!merchantName.trim() || isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage("Enter a merchant and an amount greater than 0.");
      return;
    }

    setIsSaving(true);
    try {
      await createTransaction({
        merchantName: merchantName.trim(),
        amount: parsedAmount,
        category,
        type,
        date: when.toISOString(),
      });
      navigation.goBack(); // Dashboard refetches on focus
    } catch {
      setErrorMessage("Could not save transaction. Check your connection and try again.");
      setIsSaving(false);
    }
  };

  const renderPicker = (mode: "date" | "time") =>
      Platform.OS === "ios" ? (
          <View style={styles.pickerWrap}>
            <DateTimePicker value={when} mode={mode} display="compact" onChange={(_, d) => d && setWhen(d)} />
          </View>
      ) : (
          <Pressable style={styles.field} onPress={() => setAndroidPicker(mode)}>
            <Text style={styles.fieldValue}>
              {format(when, mode === "date" ? "MMM d, yyyy" : "h:mm a")}
            </Text>
          </Pressable>
      );

  return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={colors.primary} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Add Transaction</Text>
            <Text style={styles.subtitle}>Record a new expense or income</Text>
          </View>
        </View>

        <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
        >
          <Card>
            <Text style={[styles.label, styles.centered]}>TRANSACTION AMOUNT</Text>
            <View style={styles.amountRow}>
              <Text style={styles.amountPrefix}>{type === "expense" ? "-$" : "+$"}</Text>
              <TextInput
                  style={styles.amountInput}
                  placeholder="0.00"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="decimal-pad"
                  value={amount}
                  onChangeText={setAmount}
              />
            </View>
            <View style={styles.toggle}>
              {(["expense", "income"] as const).map((t) => (
                  <Pressable
                      key={t}
                      style={[styles.toggleOption, type === t && styles.toggleActive]}
                      onPress={() => setType(t)}
                  >
                    <Text style={[styles.toggleText, type === t && styles.toggleTextActive]}>
                      {t === "expense" ? "Expense" : "Income"}
                    </Text>
                  </Pressable>
              ))}
            </View>
          </Card>

          <Text style={styles.label}>MERCHANT / DESCRIPTION</Text>
          <View style={styles.field}>
            <TextInput
                style={styles.fieldInput}
                placeholder="e.g. Whole Foods, Uber, landlord"
                value={merchantName}
                onChangeText={setMerchantName}
            />
          </View>

          <Text style={styles.label}>SELECT CATEGORY</Text>
          <Pressable style={styles.field} onPress={() => setDropdownOpen(!dropdownOpen)}>
            <Text style={styles.fieldValue}>{category}</Text>
            <Ionicons
                name={dropdownOpen ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.textSecondary}
            />
          </Pressable>
          {dropdownOpen && (
              <View style={styles.dropdown}>
                {options.map((name) => (
                    <Pressable
                        key={name}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setManualCategory(name);
                          setDropdownOpen(false);
                        }}
                    >
                      <Text style={[styles.dropdownText, name === category && styles.dropdownTextActive]}>
                        {name}
                      </Text>
                    </Pressable>
                ))}
              </View>
          )}
          {isClassifying && <Text style={styles.hint}>Suggesting a category…</Text>}
          {!isClassifying && mlSuggestion && !manualCategory && (
              <Text style={styles.hint}>Suggested by classifier</Text>
          )}
          <View style={styles.dateRow}>
            <View style={styles.half}>
              <Text style={styles.label}>DATE</Text>
              {renderPicker("date")}
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>TIME</Text>
              {renderPicker("time")}
            </View>
          </View>

          {androidPicker && (
              <DateTimePicker
                  value={when}
                  mode={androidPicker}
                  onChange={(_, d) => {
                    setAndroidPicker(null);
                    if (d) setWhen(d);
                  }}
              />
          )}

          {errorMessage && <Text style={styles.error}>{errorMessage}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
              style={[styles.saveButton, isSaving && styles.saveDisabled]}
              onPress={handleSave}
              disabled={isSaving}
          >
            {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save Transaction</Text>}
          </Pressable>
        </View>
      </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  headerText: { flex: 1 },
  title: { fontSize: 20, fontWeight: "bold", color: colors.textPrimary },
  subtitle: { fontSize: 13, color: colors.textSecondary },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  label: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.8,
    color: colors.textSecondary,
    marginBottom: 6,
    marginTop: spacing.sm,
  },
  centered: { textAlign: "center" },
  amountRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginVertical: spacing.sm },
  amountPrefix: { fontSize: 36, fontWeight: "bold", color: colors.textPrimary },
  amountInput: { fontSize: 36, fontWeight: "bold", color: colors.textPrimary, minWidth: 120, padding: 0 },
  toggle: { flexDirection: "row", backgroundColor: colors.background, borderRadius: radius.md, padding: 4 },
  toggleOption: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: radius.md - 4 },
  toggleActive: { backgroundColor: colors.primarySoft },
  toggleText: { color: colors.textSecondary, fontWeight: "600" },
  toggleTextActive: { color: colors.primary },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  fieldInput: { flex: 1, color: colors.textPrimary },
  fieldValue: { flex: 1, color: colors.textPrimary },
  dropdown: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginTop: 4,
  },
  dropdownItem: { paddingHorizontal: 14, paddingVertical: 12 },
  dropdownText: { color: colors.textPrimary },
  dropdownTextActive: { color: colors.primary, fontWeight: "700" },
  dateRow: { flexDirection: "row", gap: spacing.md },
  half: { flex: 1 },
  pickerWrap: { alignItems: "flex-start" },
  error: { color: colors.danger, marginTop: spacing.md },
  footer: { padding: spacing.lg },
  saveButton: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 16, alignItems: "center" },
  saveDisabled: { opacity: 0.6 },
  saveText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  hint: { fontSize: 12, color: colors.textSecondary, marginTop: 4 },
});