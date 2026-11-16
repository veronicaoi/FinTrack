import React, { useCallback, useState } from "react";
import {
    View,
    Text,
    TextInput,
    Pressable,
    ScrollView,
    Alert,
    StyleSheet,
    ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { isSameMonth } from "date-fns";

import { fetchCategories, createCategory, deleteCategory, fetchTransactions } from "@/services/api";
import Card from "@/components/Card";
import { colors, spacing, radius } from "@/theme";

interface Category {
    _id: string;
    name: string;
    limit?: number;
}

interface Txn {
    amount: number;
    category: string;
    createdAt: string;
    type?: "expense" | "income";
}

const BAR_COLORS = ["#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#10b981", "#06b6d4"];
const OVER_THRESHOLD = 0.9;

export default function CategoriesScreen() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [spent, setSpent] = useState<Record<string, number>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [newName, setNewName] = useState("");
    const [newLimit, setNewLimit] = useState("");

    const load = useCallback(() => {
        setIsLoading(true);
        Promise.all([fetchCategories(), fetchTransactions()])
            .then(([cats, txns]: [Category[], Txn[]]) => {
                // Spent = this month's expenses, grouped by category name.
                const now = new Date();
                const totals: Record<string, number> = {};
                for (const t of txns) {
                    if (t.type === "income" || !isSameMonth(new Date(t.createdAt), now)) continue;
                    totals[t.category] = (totals[t.category] ?? 0) + t.amount;
                }
                setCategories(cats);
                setSpent(totals);
                setErrorMessage(null);
            })
            .catch(() => setErrorMessage("Could not load budgets."))
            .finally(() => setIsLoading(false));
    }, []);

    useFocusEffect(load);

    const handleCreate = async () => {
        if (!newName.trim()) {
            setErrorMessage("Enter a category name.");
            return;
        }
        const limit = parseFloat(newLimit);
        try {
            await createCategory(newName.trim(), isNaN(limit) ? undefined : limit);
            setNewName("");
            setNewLimit("");
            setFormOpen(false);
            setErrorMessage(null);
            load();
        } catch {
            setErrorMessage("Could not add category.");
        }
    };

    const confirmDelete = (c: Category) =>
        Alert.alert("Delete budget", `Delete "${c.name}"?`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await deleteCategory(c._id);
                        load();
                    } catch {
                        setErrorMessage("Could not delete category.");
                    }
                },
            },
        ]);

    return (
        <SafeAreaView style={styles.screen} edges={["top"]}>
            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
            >
                <Text style={styles.title}>Monthly Budgets</Text>
                <Text style={styles.subtitle}>Category spending ceilings</Text>

                {errorMessage && <Text style={styles.error}>{errorMessage}</Text>}
                {isLoading && <ActivityIndicator style={styles.spacer} />}
                {!isLoading && categories.length === 0 && (
                    <Text style={styles.empty}>No budgets yet. Create one below.</Text>
                )}

                {categories.map((c, i) => {
                    const spentAmount = spent[c.name] ?? 0;
                    const limit = c.limit ?? 0;
                    const ratio = limit > 0 ? spentAmount / limit : 0;
                    const isOver = limit > 0 && ratio >= OVER_THRESHOLD;
                    const barColor = isOver ? colors.danger : BAR_COLORS[i % BAR_COLORS.length];

                    return (
                        <Card key={c._id} style={isOver ? styles.overCard : undefined}>
                            <View style={styles.cardHeader}>
                                <Text style={styles.cardTitle}>{c.name}</Text>
                                <View style={styles.headerRight}>
                                    {isOver && (
                                        <View style={styles.badge}>
                                            <Text style={styles.badgeText}>Over 90% Spent</Text>
                                        </View>
                                    )}
                                    <Pressable onPress={() => confirmDelete(c)} hitSlop={10}>
                                        <Ionicons name="trash-outline" size={18} color={colors.textSecondary} />
                                    </Pressable>
                                </View>
                            </View>

                            {limit > 0 && (
                                <View style={styles.track}>
                                    <View
                                        style={[styles.fill, { width: `${Math.min(ratio, 1) * 100}%`, backgroundColor: barColor }]}
                                    />
                                </View>
                            )}

                            <View style={styles.amountsRow}>
                                <Text style={styles.spentText}>${spentAmount.toFixed(2)} spent</Text>
                                <Text style={styles.limitText}>{limit > 0 ? `Limit: $${limit.toFixed(0)}` : "No limit set"}</Text>
                            </View>
                        </Card>
                    );
                })}

                {formOpen ? (
                    <Card>
                        <Text style={styles.cardTitle}>New Budget</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Category name (e.g. Dining)"
                            value={newName}
                            onChangeText={setNewName}
                        />
                        <TextInput
                            style={styles.input}
                            placeholder="Monthly limit (e.g. 250)"
                            keyboardType="decimal-pad"
                            value={newLimit}
                            onChangeText={setNewLimit}
                        />
                        <View style={styles.formButtons}>
                            <Pressable style={styles.secondaryButton} onPress={() => setFormOpen(false)}>
                                <Text style={styles.secondaryText}>Cancel</Text>
                            </Pressable>
                            <Pressable style={styles.primaryButton} onPress={handleCreate}>
                                <Text style={styles.primaryText}>Create</Text>
                            </Pressable>
                        </View>
                    </Card>
                ) : (
                    <Pressable style={styles.dashedButton} onPress={() => setFormOpen(true)}>
                        <Text style={styles.dashedText}>+ Create Custom Budget</Text>
                    </Pressable>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: 48 },
    title: { fontSize: 24, fontWeight: "bold", color: colors.textPrimary },
    subtitle: { color: colors.textSecondary, marginBottom: spacing.md },
    overCard: { borderWidth: 1, borderColor: "#f5b7b1" },
    cardHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: spacing.sm,
    },
    cardTitle: { fontSize: 16, fontWeight: "bold", color: colors.textPrimary },
    headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
    badge: { backgroundColor: colors.dangerSoft, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
    badgeText: { color: colors.danger, fontSize: 11, fontWeight: "600" },
    track: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden" },
    fill: { height: 8, borderRadius: 4 },
    amountsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.sm },
    spentText: { color: colors.textSecondary, fontSize: 12 },
    limitText: { color: colors.textPrimary, fontSize: 12, fontWeight: "600" },
    empty: { color: colors.textSecondary, marginVertical: spacing.md },
    error: { color: colors.danger, marginBottom: spacing.sm },
    spacer: { marginVertical: spacing.md },
    input: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        padding: 10,
        marginTop: spacing.sm,
    },
    formButtons: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
    secondaryButton: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 12,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
    },
    secondaryText: { color: colors.textSecondary, fontWeight: "600" },
    primaryButton: {
        flex: 1,
        alignItems: "center",
        paddingVertical: 12,
        borderRadius: radius.md,
        backgroundColor: colors.primary,
    },
    primaryText: { color: "#fff", fontWeight: "600" },
    dashedButton: {
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderColor: colors.primaryLight,
        borderRadius: radius.md,
        paddingVertical: 16,
        alignItems: "center",
    },
    dashedText: { color: colors.primary, fontWeight: "600" },
});