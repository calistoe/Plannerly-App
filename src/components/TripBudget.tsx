import { ThemeView, ThemeText, ThemePressable, ThemeScrollView, ThemeTextInput, ThemeActivityIndicator, ThemeIonicons } from "@/components/ThemedPrimitives";
import CommentButton from "@/components/CommentButton";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

const NAVY = "#001B48",
  BLUE = "#02457A",
  MUTED = "#58788D",
  BG = "#F2F7FA";
const CATEGORIES = [
  {
    name: "Accommodation",
    color: "#8177D6",
    light: "#F0ECFF",
    icon: "bed-outline",
  },
  {
    name: "Food & Drinks",
    color: "#D88A42",
    light: "#FFF1E2",
    icon: "restaurant-outline",
  },
  {
    name: "Transportation",
    color: "#219C9A",
    light: "#DDF6F1",
    icon: "car-outline",
  },
  {
    name: "Activities",
    color: "#D978A2",
    light: "#FCE8F1",
    icon: "sparkles-outline",
  },
  { name: "Shopping", color: "#B59627", light: "#FFF7D8", icon: "bag-outline" },
  {
    name: "Other",
    color: "#6B8399",
    light: "#EAF0F5",
    icon: "ellipsis-horizontal-outline",
  },
] as const;
type Member = { user_id: string; role: string; status: string };
type Expense = {
  id: string;
  trip_id: string;
  title: string;
  amount: number;
  category: string | null;
  paid_by: string | null;
  split_type: string;
  expense_date: string;
  note: string | null;
  deleted_at: string | null;
  funding_source: "personal" | "group_fund";
};
type Split = { expense_id: string; user_id: string; amount: number };
type Payer = { expense_id: string; user_id: string; amount: number };
type Contribution = {
  id: string;
  user_id: string;
  amount: number;
  note: string | null;
  paid_at: string;
};
type Settlement = {
  id: string;
  expense_id: string | null;
  from_user_id: string;
  to_user_id: string;
  amount: number;
  note: string | null;
  paid_at: string;
};
type Props = {
  tripId: string;
  currency: string;
  budget: number;
  contributionTarget: number;
  canEdit: boolean;
  onSyncChange?: (live: boolean) => void;
};
type Draft = {
  title: string;
  amount: string;
  category: string;
  paidBy: string;
  payers: string[];
  date: string;
  note: string;
  splitType: "equal" | "individual";
  selected: string[];
  fundingSource: "personal" | "group_fund";
};
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(d.getDate()).padStart(2, "0")}`;
};
const isDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(new Date(`${v}T12:00:00Z`).getTime()) &&
  new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
const toAmount = (s: string) => {
  const t = s.trim();
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
};
const money = (v: number, c: string) =>
  `${c === "PHP" ? "₱" : c + " "}${Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
const cat = (name: string | null) =>
  CATEGORIES.find((x) => x.name === name) || CATEGORIES[5];
const fdate = (d: string) =>
  isDate(d)
    ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : d;
const field = (
  label: string,
  value: string,
  onChangeText: (t: string) => void,
  placeholder: string,
  keyboardType: "default" | "decimal-pad" = "default",
  multiline = false
) => (
  <ThemeView style={{ marginBottom: 14 }}>
    <ThemeText style={st.fieldLabel}>{label}</ThemeText>
    <ThemeTextInput
      style={[st.input, multiline && { height: 76, textAlignVertical: "top" }]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#91A6B5"
      keyboardType={keyboardType}
      multiline={multiline}
    />
  </ThemeView>
);
let syncSequence = 0;
export default function TripBudget({
  tripId,
  currency,
  budget,
  contributionTarget,
  canEdit,
  onSyncChange,
}: Props) {
  const [userId, setUserId] = useState("");
  const [accountFullName, setAccountFullName] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [splits, setSplits] = useState<Split[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [payers, setPayers] = useState<Payer[]>([]);
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const { width: viewportWidth } = useWindowDimensions();
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [dateMonth, setDateMonth] = useState(new Date());
  const [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [modal, setModal] = useState<
      "expense" | "contribution" | "settlement" | "confirm" | "notice" | null
    >(null),
    [notice, setNotice] = useState({ title: "", message: "" });
  const [editing, setEditing] = useState<string | null>(null),
    [deleting, setDeleting] = useState<{
      kind: "expense" | "contribution" | "settlement";
      id: string;
    } | null>(null);
  const [draft, setDraft] = useState<Draft>({
    title: "",
    amount: "",
    category: "Food & Drinks",
    paidBy: "",
    payers: [],
    date: today(),
    note: "",
    splitType: "equal",
    selected: [],
    fundingSource: "personal",
  });
  const [contributor, setContributor] = useState(""),
    [contribAmount, setContribAmount] = useState(""),
    [contribNote, setContribNote] = useState("");
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [settleExpense, setSettleExpense] = useState("");
  const [settleFrom, setSettleFrom] = useState("");
  const [settleTo, setSettleTo] = useState("");
  const [settleAmount, setSettleAmount] = useState("");
  const [settleNote, setSettleNote] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [noticeKind, setNoticeKind] = useState<"success" | "info">("info");
  const [showFundHistory, setShowFundHistory] = useState(false);
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    spending: true,
    expenses: true,
    members: true,
    outstanding: true,
    fund: true,
  });
  const toggleSection = (key: string) =>
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const sectionChevron = (key: string) => (
    <ThemeIonicons
      name={expandedSections[key] ? "chevron-up" : "chevron-down"}
      size={19}
      color={MUTED}
    />
  );
  const notify = (
    title: string,
    message: string,
    kind: "success" | "info" = "info"
  ) => {
    setNoticeKind(kind);
    setNotice({ title, message });
    setModal("notice");
  };
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const auth = await supabase.auth.getUser();
      if (auth.error) throw auth.error;
      setUserId(auth.data.user?.id || "");
      const meta = auth.data.user?.user_metadata ?? {};
      const accountName =
        meta.full_name ||
        meta.name ||
        meta.username ||
        auth.data.user?.email?.split("@")[0] ||
        "";
      setAccountFullName(String(accountName).trim());
      const [m, e, s, c, pay, stl] = await Promise.all([
        supabase
          .from("trip_members")
          .select("user_id,role,status")
          .eq("trip_id", tripId)
          .eq("status", "confirmed"),
        supabase
          .from("expenses")
          .select(
            "id,trip_id,title,amount,category,paid_by,split_type,expense_date,note,deleted_at,funding_source"
          )
          .eq("trip_id", tripId)
          .is("deleted_at", null)
          .order("expense_date", { ascending: false }),
        supabase
          .from("expense_splits")
          .select("expense_id,user_id,amount")
          .eq("trip_id", tripId),
        supabase
          .from("contribution_payments")
          .select("id,user_id,amount,note,paid_at")
          .eq("trip_id", tripId)
          .order("paid_at", { ascending: false }),
        supabase
          .from("expense_payers")
          .select("expense_id,user_id,amount")
          .eq("trip_id", tripId),
        supabase
          .from("budget_settlements")
          .select("id,expense_id,from_user_id,to_user_id,amount,note,paid_at")
          .eq("trip_id", tripId)
          .order("paid_at", { ascending: false }),
      ]);
      for (const r of [m, e, s, c, pay, stl]) if (r.error) throw r.error;
      const mm = (m.data || []) as Member[];
      setMembers(mm);
      setExpenses((e.data || []) as Expense[]);
      setSplits((s.data || []) as Split[]);
      setPayers((pay.data || []) as Payer[]);
      setContributions((c.data || []) as Contribution[]);
      setSettlements((stl.data || []) as Settlement[]);
      // The existing trip_member_profiles view is used only for friendly display names.
      const profile = await supabase
        .from("trip_member_profiles")
        .select("*")
        .eq("trip_id", tripId);
      const display: Record<string, string> = {};
      if (!profile.error)
        (profile.data || []).forEach((p: any) => {
          display[p.user_id] = p.full_name || p.username || "";
        });
      setNames(display);
      const av: Record<string, string> = {};
      if (!profile.error)
        (profile.data || []).forEach((p: any) => {
          const u =
            p.avatar_url || p.profile_picture_url || p.picture || p.photo_url;
          if (typeof u === "string" && u.startsWith("http")) av[p.user_id] = u;
        });
      const own =
        auth.data.user?.user_metadata?.avatar_url ||
        auth.data.user?.user_metadata?.picture;
      if (auth.data.user?.id && typeof own === "string")
        av[auth.data.user.id] = own;
      setAvatars(av);
    } catch (e: any) {
      setError(e?.message || "Unable to load budget data.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    onSyncChange?.(false);
    const refresh = () => {
      if (!active) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        if (active) void load();
      }, 120);
    };
    const channel = supabase.channel(
      `TripBudget-${tripId}-${Date.now()}-${++syncSequence}`
    );
    for (const table of [
      "expenses",
      "expense_splits",
      "expense_payers",
      "contribution_payments",
      "budget_settlements",
      "trip_members",
    ]) {
      channel.on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table,
          filter: `trip_id=eq.${tripId}`,
        },
        refresh
      );
      channel.on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table,
          filter: `trip_id=eq.${tripId}`,
        },
        refresh
      );
      channel.on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table },
        refresh
      );
    }
    channel.subscribe((status) => {
      if (!active) return;
      onSyncChange?.(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") refresh();
    });
    void load();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      onSyncChange?.(false);
      void supabase.removeChannel(channel);
    };
  }, [load, tripId, onSyncChange]);
  const memberName = (id: string | null) =>
    !id
      ? "Unknown member"
      : id === userId
      ? names[id] || accountFullName || `Member ${id.slice(0, 6)}`
      : names[id] || `Member ${id.slice(0, 6)}`;
  const spent = useMemo(
    () => expenses.reduce((a, e) => a + Number(e.amount), 0),
    [expenses]
  );
  const paid = useMemo(
    () => contributions.reduce((a, c) => a + Number(c.amount), 0),
    [contributions]
  );
  const fundSpent = expenses
    .filter((e) => e.funding_source === "group_fund")
    .reduce((a, e) => a + Number(e.amount), 0);
  const fundAvailable = paid - fundSpent;
  const remaining = budget - spent;
  const percent = budget > 0 ? (spent / budget) * 100 : 0;
  const memberTotals = useMemo(
    () =>
      members.map((m) => ({
        id: m.user_id,
        paid: contributions
          .filter((c) => c.user_id === m.user_id)
          .reduce((a, c) => a + Number(c.amount), 0),
        purchases: payers
          .filter(
            (p) =>
              p.user_id === m.user_id &&
              expenses.some(
                (e) =>
                  e.id === p.expense_id && e.funding_source !== "group_fund"
              )
          )
          .reduce((a, p) => a + Number(p.amount), 0),
        share: splits
          .filter(
            (s) =>
              s.user_id === m.user_id &&
              expenses.some(
                (e) =>
                  e.id === s.expense_id && e.funding_source !== "group_fund"
              )
          )
          .reduce((a, s) => a + Number(s.amount), 0),
      })),
    [members, contributions, expenses, splits, payers]
  );
  const balances = useMemo(
    () =>
      memberTotals.map((m) => {
        const sent = settlements
          .filter((x) => x.from_user_id === m.id)
          .reduce((a, x) => a + Number(x.amount), 0);
        const received = settlements
          .filter((x) => x.to_user_id === m.id)
          .reduce((a, x) => a + Number(x.amount), 0);
        const net =
          Math.round((m.purchases - m.share + sent - received) * 100) / 100;
        return { ...m, net, sent, received };
      }),
    [memberTotals, settlements]
  );
  const suggestedTransfers = useMemo(() => {
    const creditors = balances
      .filter((m) => m.net > 0.005)
      .map((m) => ({ id: m.id, cents: Math.round(m.net * 100) }));
    const debtors = balances
      .filter((m) => m.net < -0.005)
      .map((m) => ({ id: m.id, cents: Math.round(-m.net * 100) }));
    const out: { from: string; to: string; amount: number }[] = [];
    let i = 0,
      j = 0;
    while (i < debtors.length && j < creditors.length) {
      const cents = Math.min(debtors[i].cents, creditors[j].cents);
      if (cents > 0)
        out.push({
          from: debtors[i].id,
          to: creditors[j].id,
          amount: cents / 100,
        });
      debtors[i].cents -= cents;
      creditors[j].cents -= cents;
      if (debtors[i].cents === 0) i++;
      if (creditors[j].cents === 0) j++;
    }
    return out;
  }, [balances]);
  const categories = useMemo(
    () =>
      CATEGORIES.map((c) => ({
        ...c,
        total: expenses
          .filter((e) => e.category === c.name)
          .reduce((a, e) => a + Number(e.amount), 0),
      })).filter((c) => c.total > 0),
    [expenses]
  );
  const startExpense = (e?: Expense) => {
    const ids = e
      ? splits.filter((s) => s.expense_id === e.id).map((s) => s.user_id)
      : members.map((m) => m.user_id);
    if (
      e &&
      settlements.some((x) => x.expense_id === e.id || x.expense_id === null)
    )
      return notify(
        "Can't Edit Expense Yet",
        "There are repayment records to review before you can edit this expense. Go to Outstanding Balance → Reimbursement History and review the related payments first. This helps keep everyone's balances accurate."
      );
    setEditing(e?.id || null);
    setDraft({
      title: e?.title || "",
      amount: e ? String(e.amount) : "",
      category: e?.category || "Food & Drinks",
      paidBy: e?.paid_by || userId || members[0]?.user_id || "",
      payers: e
        ? payers.filter((p) => p.expense_id === e.id).map((p) => p.user_id)
        : [userId || members[0]?.user_id || ""].filter(Boolean),
      date: e?.expense_date || today(),
      note: e?.note || "",
      splitType: e?.split_type === "individual" ? "individual" : "equal",
      selected: ids.length ? ids : members.map((m) => m.user_id),
      fundingSource: e?.funding_source || "personal",
    });
    setDatePickerOpen(false);
    setDateMonth(new Date(`${e?.expense_date || today()}T12:00:00`));
    setModal("expense");
  };
  const saveExpense = async () => {
    const amount = toAmount(draft.amount);
    if (!draft.title.trim() || draft.title.trim().length > 120)
      return notify(
        "Expense title required",
        "Enter an expense name of up to 120 characters."
      );
    if (!Number.isFinite(amount) || amount <= 0)
      return notify(
        "Invalid amount",
        "Enter a positive amount with up to two decimal places."
      );
    if (!isDate(draft.date))
      return notify("Invalid date", "Use a real date in YYYY-MM-DD format.");
    const selected =
      draft.splitType === "individual"
        ? draft.selected.slice(0, 1)
        : draft.selected;
    if (!selected.length)
      return notify(
        "Choose a member",
        "Select at least one member to allocate this expense to."
      );
    if (draft.fundingSource === "personal" && !draft.payers.length)
      return notify("Choose a payer", "Select at least one member who paid.");
    setSaving(true);
    const { error: err } = await supabase.rpc("budget_save_expense_v2", {
      p_trip_id: tripId,
      p_title: draft.title.trim(),
      p_amount: amount,
      p_category: draft.category,
      p_paid_by: draft.payers[0],
      p_payers: draft.payers,
      p_expense_date: draft.date,
      p_note: draft.note,
      p_split_type: draft.splitType,
      p_members: selected,
      p_expense_id: editing,
      p_funding_source: draft.fundingSource,
    });
    setSaving(false);
    if (err) return notify("Couldn't save expense", err.message);
    setModal(null);
    await load();
    notify(
      editing ? "Expense Updated" : "Expense Added",
      editing
        ? "Your expense changes have been saved and everyone’s balances are up to date."
        : "Your expense has been added and everyone’s balances are up to date.",
      "success"
    );
  };
  const saveContribution = async () => {
    const amount = toAmount(contribAmount);
    if (!Number.isFinite(amount) || amount <= 0)
      return notify(
        "Invalid amount",
        "Enter a positive contribution with up to two decimal places."
      );
    if (!contributor)
      return notify("Choose a member", "Select the member who contributed.");
    setSaving(true);
    const { error: err } = await supabase.rpc("budget_save_contribution", {
      p_trip_id: tripId,
      p_user_id: contributor,
      p_amount: amount,
      p_note: contribNote,
    });
    setSaving(false);
    if (err) return notify("Couldn't save contribution", err.message);
    setModal(null);
    await load();
    notify(
      "Money Added to Fund",
      "The contribution has been recorded and your group fund balance has been updated.",
      "success"
    );
  };
  const saveSettlement = async () => {
    const amount = toAmount(settleAmount);
    if (!settleExpense)
      return notify(
        "Choose an expense",
        "Select the personal expense this reimbursement covers."
      );
    if (!settleFrom || !settleTo || settleFrom === settleTo)
      return notify(
        "Choose members",
        "Select different sender and recipient members."
      );
    if (!Number.isFinite(amount) || amount <= 0)
      return notify("Invalid amount", "Enter a positive reimbursement amount.");
    setSaving(true);
    const { error: err } = await supabase.rpc(
      "budget_record_expense_settlement",
      {
        p_trip_id: tripId,
        p_expense_id: settleExpense,
        p_from_user_id: settleFrom,
        p_to_user_id: settleTo,
        p_amount: amount,
        p_note: settleNote,
      }
    );
    setSaving(false);
    if (err) return notify("Couldn't record reimbursement", err.message);
    setModal(null);
    await load();
    notify(
      "Repayment Recorded",
      "The repayment has been saved. Everyone’s remaining balances have been updated.",
      "success"
    );
  };
  const confirmDelete = async () => {
    if (!deleting || saving) return;
    const deletedKind = deleting.kind;
    setSaving(true);
    const { error: err } = await supabase.rpc(
      deleting.kind === "expense"
        ? "budget_delete_expense"
        : deleting.kind === "contribution"
        ? "budget_delete_contribution"
        : "budget_delete_settlement",
      deleting.kind === "expense"
        ? { p_trip_id: tripId, p_expense_id: deleting.id }
        : deleting.kind === "contribution"
        ? { p_trip_id: tripId, p_contribution_id: deleting.id }
        : { p_trip_id: tripId, p_settlement_id: deleting.id }
    );
    setSaving(false);
    setDeleting(null);
    if (err) {
      const message = err.message || "Something went wrong. Please try again.";
      if (
        deleting.kind === "expense" &&
        (message.includes("Reconcile reimbursements first") ||
          message.includes("older unlinked repayments") ||
          message.includes("linked to this expense"))
      ) {
        return notify(
          "Can't Delete Expense Yet",
          "There are repayment records to review before you can delete this expense. Go to Outstanding Balance → Reimbursement History and review any related repayments first. This helps keep everyone's balances accurate."
        );
      }
      return notify("Couldn't delete", message);
    }
    setModal(null);
    await load();
    notify(
      deletedKind === "expense"
        ? "Expense Deleted"
        : deletedKind === "settlement"
        ? "Repayment Removed"
        : "Contribution Removed",
      deletedKind === "expense"
        ? "The expense has been removed and the budget totals have been updated."
        : deletedKind === "settlement"
        ? "The repayment record has been removed and the remaining balances have been updated."
        : "The contribution has been removed and your group fund balance has been updated.",
      "success"
    );
  };
  const rowButton = (
    label: string,
    onPress: () => void,
    iconName: string,
    color = BLUE
  ) => (
    <ThemePressable onPress={onPress} style={st.smallButton}>
      <ThemeIonicons name={iconName as any} size={15} color={color} />
      <ThemeText style={[st.smallButtonText, { color }]}>{label}</ThemeText>
    </ThemePressable>
  );
  if (loading)
    return (
      <ThemeView style={{ padding: 42, alignItems: "center" }}>
        <ThemeActivityIndicator color={BLUE} />
        <ThemeText style={st.hint}>Loading trip finances...</ThemeText>
      </ThemeView>
    );
  if (error)
    return (
      <ThemeView style={st.panel}>
        <ThemeText style={st.title}>Budget unavailable</ThemeText>
        <ThemeText style={st.hint}>{error}</ThemeText>
        {rowButton("Try again", () => void load(), "refresh-outline")}
      </ThemeView>
    );
  return (
    <ThemeView style={{ gap: 14, paddingTop: 4, paddingBottom: 12 }}>
      <ThemeView style={st.headingRow}>
        <ThemeView style={{ flex: 1 }}>
          <ThemeText style={st.eyebrow}>YOUR TRIP, YOUR NUMBERS</ThemeText>
          <ThemeText style={st.title}>Budget overview</ThemeText>
          <ThemeText style={st.hint}>Shared spending and member contributions</ThemeText>
        </ThemeView>
        <ThemeView style={st.headingIcon}>
          <ThemeIonicons name="wallet-outline" size={23} color="#188D82" />
        </ThemeView>
      </ThemeView>
      <ThemeView style={st.hero}>
        <ThemeView style={st.heroDecor} />
        <ThemeText style={st.heroLabel}>TOTAL TRIP BUDGET</ThemeText>
        <ThemeText style={st.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
          {money(budget, currency)}
        </ThemeText>
        <ThemeView style={st.heroRow}>
          <ThemeText style={st.heroSmall}>{money(spent, currency)} spent</ThemeText>
          <ThemeText style={st.heroSmall}>
            {budget > 0 ? `${Math.round(percent)}% used` : "No budget set"}
          </ThemeText>
        </ThemeView>
        <ThemeView style={st.track}>
          <ThemeView
            style={[
              st.fill,
              {
                width: `${Math.min(100, Math.max(0, percent))}%`,
                backgroundColor: percent > 100 ? "#FF998C" : "#73DCC7",
              },
            ]}
          />
        </ThemeView>
        <ThemeText
          style={[
            st.heroRemaining,
            { color: remaining < 0 ? "#FFB5AB" : "#B5F4E4" },
          ]}
        >
          {remaining < 0
            ? `${money(Math.abs(remaining), currency)} over budget`
            : `${money(remaining, currency)} remaining`}
        </ThemeText>
      </ThemeView>
      <ThemeView style={st.twoCols}>
        <ThemeView style={[st.stat, { backgroundColor: "#E2F5EF" }]}>
          <ThemeIonicons name="receipt-outline" size={21} color="#1A8B77" />
          <ThemeText style={st.statLabel}>Total expenses</ThemeText>
          <ThemeText
            style={[st.statNumber, { color: "#176B5C" }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {money(spent, currency)}
          </ThemeText>
        </ThemeView>
        <ThemeView style={[st.stat, { backgroundColor: "#FFF0DF" }]}>
          <ThemeIonicons name="cash-outline" size={21} color="#C47D35" />
          <ThemeText style={st.statLabel}>Group contributions</ThemeText>
          <ThemeText
            style={[st.statNumber, { color: "#9B6128" }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {money(paid, currency)}
          </ThemeText>
        </ThemeView>
      </ThemeView>
      <ThemeView style={[st.panel, { backgroundColor: "#EDEBFC" }]}>
        <ThemeView style={st.line}>
          <ThemeIonicons
            name="information-circle-outline"
            color="#6F65B8"
            size={18}
          />
          <ThemeText style={[st.body, { flex: 1, color: "#5E548F" }]}>
            Contributions are funds paid into the group, not extra expenses.
          </ThemeText>
        </ThemeView>
        {contributionTarget > 0 && (
          <ThemeText style={[st.hint, { marginTop: 7, color: "#6F65B8" }]}>
            Suggested contribution per member from Trip Details:{" "}
            {money(contributionTarget, currency)}
          </ThemeText>
        )}
        {budget > 0 && percent >= 80 && (
          <ThemeText
            style={[
              st.hint,
              {
                color: percent > 100 ? "#A73F51" : "#A46D26",
                marginTop: 8,
                fontWeight: "700",
              },
            ]}
          >
            {percent > 100
              ? "Your expenses exceed the planned budget."
              : "You're approaching the planned budget."}
          </ThemeText>
        )}
      </ThemeView>
      <ThemeView style={st.panel}>
        <ThemePressable
          accessibilityRole="button"
          accessibilityLabel="Spending Breakdown, toggle details"
          accessibilityState={{ expanded: !!expandedSections.spending }}
          onPress={() => toggleSection("spending")}
          style={st.collapsibleHeader}
        >
          <ThemeView style={{ flex: 1, minWidth: 0 }}>
            <ThemeText style={st.sectionTitle}>Spending Breakdown</ThemeText>
            <ThemeText style={st.hint}>Expenses by category</ThemeText>
          </ThemeView>
          {sectionChevron("spending")}
        </ThemePressable>
        {expandedSections.spending && (
          <>
            <ThemeView style={st.sectionInner}>
              {!categories.length ? (
                <ThemeText style={st.empty}>
                  No expenses yet. Add one to see your spending by category.
                </ThemeText>
              ) : (
                categories.map((c) => (
                  <ThemeView key={c.name} style={st.spendingCategoryCard}>
                    <ThemeView style={st.line}>
                      <ThemeView style={[st.dot, { backgroundColor: c.color }]} />
                      <ThemeText style={[st.body, { flex: 1 }]}>{c.name}</ThemeText>
                      <ThemeText style={st.amountText}>
                        {money(c.total, currency)}
                      </ThemeText>
                    </ThemeView>
                    <ThemeView
                      style={[
                        st.track,
                        { backgroundColor: "#EDF1F5", marginTop: 7 },
                      ]}
                    >
                      <ThemeView
                        style={[
                          st.fill,
                          {
                            width: `${spent ? (c.total / spent) * 100 : 0}%`,
                            backgroundColor: c.color,
                          },
                        ]}
                      />
                    </ThemeView>
                  </ThemeView>
                ))
              )}
            </ThemeView>
          </>
        )}
      </ThemeView>
      <ThemeView style={st.panel}>
        <ThemePressable
          accessibilityRole="button"
          accessibilityLabel="Expenses, toggle details"
          accessibilityState={{ expanded: !!expandedSections.expenses }}
          onPress={() => toggleSection("expenses")}
          style={st.collapsibleHeader}
        >
          <ThemeView style={{ flex: 1, minWidth: 0 }}>
            <ThemeText style={st.sectionTitle}>Expenses</ThemeText>
            <ThemeText style={st.hint}>Who paid and who shares the cost</ThemeText>
          </ThemeView>
          {sectionChevron("expenses")}
        </ThemePressable>
        {expandedSections.expenses && (
          <>
            <ThemeView style={st.sectionInner}>
              <ThemeView style={[st.sectionHead, { justifyContent: "flex-end" }]}>
                {canEdit && (
                  <ThemePressable
                    accessibilityRole="button"
                    onPress={() => startExpense()}
                    style={[
                      st.addExpenseButton,
                      viewportWidth < 600 && {
                        paddingHorizontal: 9,
                        paddingVertical: 8,
                      },
                    ]}
                  >
                    <ThemeIonicons
                      name="add-circle-outline"
                      size={17}
                      color="#FFFFFF"
                    />
                    <ThemeText style={st.addExpenseText}>Add expense</ThemeText>
                  </ThemePressable>
                )}
              </ThemeView>
              {!expenses.length ? (
                <ThemeText style={st.empty}>
                  Your group hasn't recorded any expenses yet.
                </ThemeText>
              ) : (
                (showAll ? expenses : expenses.slice(0, 5)).map((e) => {
                  const c = cat(e.category);
                  const allocated = splits.filter((x) => x.expense_id === e.id);
                  return (
                    <ThemeView key={e.id} style={st.entry}>
                      <ThemeView
                        style={[st.entryIcon, { backgroundColor: c.light }]}
                      >
                        <ThemeIonicons
                          name={c.icon as any}
                          size={21}
                          color={c.color}
                        />
                      </ThemeView>
                      <ThemeView style={{ flex: 1, minWidth: 0 }}>
                        <ThemeText style={st.entryTitle}>{e.title}</ThemeText>
                        <ThemeText style={st.hint}>
                          {c.name} · {fdate(e.expense_date)}
                        </ThemeText>
                        <ThemeText style={st.hint}>
                          {e.funding_source === "group_fund"
                            ? "Paid from group fund"
                            : `Paid by ${
                                payers
                                  .filter((p) => p.expense_id === e.id)
                                  .map((p) => memberName(p.user_id))
                                  .join(", ") || memberName(e.paid_by)
                              }`}{" "}
                          · {allocated.length}{" "}
                          {allocated.length === 1 ? "share" : "shares"}
                        </ThemeText>
                        <ThemeView
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 6,
                            marginTop: 5,
                            borderTopWidth: 1,
                            borderTopColor: "#E2EBEF",
                            paddingTop: 4,
                          }}
                        >
                          <CommentButton
                            subtle
                            tripId={tripId}
                            targetType="expense"
                            targetId={e.id}
                            title={e.title}
                          />
                          {canEdit && (
                            <>
                              <ThemeView
                                style={{
                                  width: 1,
                                  height: 14,
                                  backgroundColor: "#D4E2E8",
                                }}
                              />
                              {rowButton(
                                "Edit",
                                () => startExpense(e),
                                "create-outline"
                              )}
                              <ThemeView
                                style={{
                                  width: 1,
                                  height: 14,
                                  backgroundColor: "#D4E2E8",
                                }}
                              />
                              {rowButton(
                                "Delete",
                                () => {
                                  setDeleting({ kind: "expense", id: e.id });
                                  setModal("confirm");
                                },
                                "trash-outline",
                                "#C85E76"
                              )}
                            </>
                          )}
                        </ThemeView>
                      </ThemeView>
                      <ThemeText style={st.entryAmount}>
                        {money(Number(e.amount), currency)}
                      </ThemeText>
                    </ThemeView>
                  );
                })
              )}
              {expenses.length > 5 &&
                rowButton(
                  showAll
                    ? "Show less"
                    : `View all ${expenses.length} expenses`,
                  () => setShowAll((x) => !x),
                  showAll ? "chevron-up" : "chevron-down"
                )}
            </ThemeView>
          </>
        )}
      </ThemeView>
      {/* Member payments: personal purchases, allocated shares, and outstanding amounts. */}
      <ThemeView style={st.panel}>
        <ThemePressable
          accessibilityRole="button"
          accessibilityLabel="Member Payments, toggle details"
          accessibilityState={{ expanded: !!expandedSections.members }}
          onPress={() => toggleSection("members")}
          style={st.collapsibleHeader}
        >
          <ThemeView style={{ flex: 1, minWidth: 0 }}>
            <ThemeText style={st.sectionTitle}>Member Payments</ThemeText>
            <ThemeText style={st.hint}>What each person paid and still owes</ThemeText>
          </ThemeView>
          {sectionChevron("members")}
        </ThemePressable>
        {expandedSections.members && (
          <>
            <ThemeView style={st.sectionInner}>
              {balances.map((m) => {
                const owing = m.net < -0.005,
                  receiving = m.net > 0.005;
                return (
                  <ThemeView key={m.id} style={st.memberPaymentCard}>
                    <ThemeView style={[st.line, { alignItems: "flex-start" }]}>
                      <ThemeView style={st.avatar}>
                        {avatars[m.id] ? (
                          <Image
                            source={{ uri: avatars[m.id] }}
                            style={{ width: 34, height: 34, borderRadius: 11 }}
                          />
                        ) : (
                          <ThemeIonicons
                            name="person-outline"
                            color="#6F65B8"
                            size={17}
                          />
                        )}
                      </ThemeView>
                      <ThemeView style={{ flex: 1, minWidth: 0, gap: 7 }}>
                        <ThemeView
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 6,
                            flexWrap: "wrap",
                          }}
                        >
                          <ThemeText style={[st.entryTitle, { flexShrink: 1 }]}>
                            {memberName(m.id)}
                          </ThemeText>
                          <ThemeView
                            style={[
                              st.paymentStatus,
                              {
                                backgroundColor: receiving
                                  ? "#E8F5F1"
                                  : owing
                                  ? "#FFF3E8"
                                  : "#F0EEFA",
                              },
                            ]}
                          >
                            <ThemeText
                              style={[
                                st.paymentStatusText,
                                {
                                  color: receiving
                                    ? "#16877F"
                                    : owing
                                    ? "#A76D30"
                                    : "#6F65B8",
                                },
                              ]}
                            >
                              {receiving
                                ? `To Receive ${money(m.net, currency)}`
                                : owing
                                ? `To Pay ${money(-m.net, currency)}`
                                : "Fully Paid"}
                            </ThemeText>
                          </ThemeView>
                        </ThemeView>
                        <ThemeView style={st.memberFigures}>
                          <ThemeView style={st.memberFigure}>
                            <ThemeText style={st.figureLabel}>AMOUNT PAID</ThemeText>
                            <ThemeText style={st.figureValue}>
                              {money(m.purchases, currency)}
                            </ThemeText>
                          </ThemeView>
                          <ThemeView style={st.memberFigure}>
                            <ThemeText style={st.figureLabel}>
                              SHARE OF EXPENSES
                            </ThemeText>
                            <ThemeText style={st.figureValue}>
                              {money(m.share, currency)}
                            </ThemeText>
                          </ThemeView>
                        </ThemeView>
                      </ThemeView>
                    </ThemeView>
                  </ThemeView>
                );
              })}
              {!members.length && (
                <ThemeText style={st.empty}>No confirmed members found.</ThemeText>
              )}
              <ThemeText style={[st.hint, { marginTop: 7 }]}>
                Share of Expenses is the original cost. To Pay and To Receive
                update when repayments are recorded.
              </ThemeText>
            </ThemeView>
          </>
        )}
      </ThemeView>
      {/* Outstanding balance and reimbursement history are visually distinct areas within one card. */}
      <ThemeView style={st.panel}>
        <ThemePressable
          accessibilityRole="button"
          accessibilityLabel="Outstanding Balance, toggle details"
          accessibilityState={{ expanded: !!expandedSections.outstanding }}
          onPress={() => toggleSection("outstanding")}
          style={st.collapsibleHeader}
        >
          <ThemeView style={{ flex: 1, minWidth: 0 }}>
            <ThemeText style={st.sectionTitle}>Outstanding Balance</ThemeText>
            <ThemeText style={st.hint}>Who needs to pay whom</ThemeText>
          </ThemeView>
          {sectionChevron("outstanding")}
        </ThemePressable>
        {expandedSections.outstanding && (
          <>
            <ThemeView style={st.sectionInner}>
              <ThemeView style={st.outstandingArea}>
                {balances.map((m) => (
                  <ThemeView
                    key={`net-${m.id}`}
                    style={[st.line, { paddingVertical: 7 }]}
                  >
                    <ThemeText style={[st.body, { flex: 1, color: NAVY }]}>
                      {memberName(m.id)}
                    </ThemeText>
                    <ThemeText
                      style={[
                        st.amountText,
                        {
                          color:
                            m.net > 0.005
                              ? "#16877F"
                              : m.net < -0.005
                              ? "#B87530"
                              : "#6F65B8",
                        },
                      ]}
                    >
                      {m.net > 0.005
                        ? `To Receive ${money(m.net, currency)}`
                        : m.net < -0.005
                        ? `To Pay ${money(-m.net, currency)}`
                        : "Fully Paid"}
                    </ThemeText>
                  </ThemeView>
                ))}
                {suggestedTransfers.length > 0 && (
                  <ThemeView style={st.suggestedArea}>
                    <ThemeText style={[st.entryTitle, { marginBottom: 5 }]}>
                      Suggested repayments
                    </ThemeText>
                    {suggestedTransfers.map((t, i) => (
                      <ThemeText key={i} style={st.body}>
                        {memberName(t.from)} → {memberName(t.to)}:{" "}
                        {money(t.amount, currency)}
                      </ThemeText>
                    ))}
                  </ThemeView>
                )}
                {canEdit && (
                  <ThemePressable
                    accessibilityRole="button"
                    onPress={() => {
                      setSettleFrom(userId || members[0]?.user_id || "");
                      setSettleTo(
                        members.find((m) => m.user_id !== userId)?.user_id || ""
                      );
                      setSettleAmount("");
                      setSettleNote("");
                      setSettleExpense("");
                      setModal("settlement");
                    }}
                    style={st.repaymentButton}
                  >
                    <ThemeIonicons
                      name="swap-horizontal-outline"
                      size={17}
                      color="#16877F"
                    />
                    <ThemeText style={st.repaymentButtonText}>Record Repayment</ThemeText>
                  </ThemePressable>
                )}
              </ThemeView>
              <ThemeView style={st.historyArea}>
                <ThemeView style={[st.sectionHead, { marginBottom: 4 }]}>
                  <ThemeView style={st.line}>
                    <ThemeIonicons name="time-outline" size={18} color="#327BB4" />
                    <ThemeText style={[st.sectionTitle, { fontSize: 14 }]}>
                      Reimbursement History
                    </ThemeText>
                  </ThemeView>
                </ThemeView>
                {!settlements.length ? (
                  <ThemeText style={st.empty}>No repayments recorded yet.</ThemeText>
                ) : (
                  settlements.map((x) => (
                    <ThemeView key={x.id} style={st.historyEntry}>
                      <ThemeView
                        style={[st.balanceIcon, { backgroundColor: "#DFF4EE" }]}
                      >
                        <ThemeIonicons name="checkmark" color="#16877F" size={16} />
                      </ThemeView>
                      <ThemeView style={{ flex: 1, minWidth: 0 }}>
                        <ThemeText style={st.entryTitle}>
                          {memberName(x.from_user_id)} paid{" "}
                          {memberName(x.to_user_id)}
                        </ThemeText>
                        <ThemeText style={st.hint}>
                          {fdate(x.paid_at.slice(0, 10))}
                          {x.expense_id
                            ? ` · ${
                                expenses.find((e) => e.id === x.expense_id)
                                  ?.title || "Expense"
                              }`
                            : " · Older reimbursement (unlinked)"}
                          {x.note ? ` · ${x.note}` : ""}
                        </ThemeText>
                      </ThemeView>
                      <ThemeText style={[st.amountText, { color: "#16877F" }]}>
                        {money(Number(x.amount), currency)}
                      </ThemeText>
                      {canEdit && (
                        <ThemePressable
                          accessibilityLabel="Delete reimbursement"
                          onPress={() => {
                            setDeleting({ kind: "settlement", id: x.id });
                            setModal("confirm");
                          }}
                        >
                          <ThemeIonicons
                            name="trash-outline"
                            size={18}
                            color="#C85E76"
                          />
                        </ThemePressable>
                      )}
                    </ThemeView>
                  ))
                )}
              </ThemeView>
              <ThemeText style={[st.hint, { marginTop: 7 }]}>
                Reimbursements are linked to expenses. To edit or delete a
                expense with repayments, review those payments in Reimbursement
                History first. Older payments may also need checking.
              </ThemeText>
            </ThemeView>
          </>
        )}
      </ThemeView>
      {/* Group Trip Fund and Fund History share one section, with different visual treatments. */}
      <ThemeView style={st.panel}>
        <ThemePressable
          accessibilityRole="button"
          accessibilityLabel="Group Trip Fund, toggle details"
          accessibilityState={{ expanded: !!expandedSections.fund }}
          onPress={() => toggleSection("fund")}
          style={st.collapsibleHeader}
        >
          <ThemeView style={{ flex: 1, minWidth: 0 }}>
            <ThemeText style={st.sectionTitle}>Group Trip Fund</ThemeText>
            <ThemeText style={st.hint}>Money collected for group funds</ThemeText>
          </ThemeView>
          {sectionChevron("fund")}
        </ThemePressable>
        {expandedSections.fund && (
          <>
            <ThemeView style={st.sectionInner}>
              <ThemeView style={st.fundSummary}>
                <ThemeText style={[st.hint, { color: "#966D44" }]}>
                  Total Money Added
                </ThemeText>
                <ThemeText
                  style={st.fundAmount}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {money(paid, currency)}
                </ThemeText>
                <ThemeText style={[st.hint, { color: "#A57B50" }]}>
                  {new Set(contributions.map((c) => c.user_id)).size}{" "}
                  {new Set(contributions.map((c) => c.user_id)).size === 1
                    ? "member has"
                    : "members have"}{" "}
                  contributed
                </ThemeText>
              </ThemeView>
              <ThemeView style={st.fundStatsRow}>
                <ThemeView style={[st.fundStatCard, { backgroundColor: "#FFF1E5" }]}>
                  <ThemeIonicons name="receipt-outline" size={20} color="#C47D35" />
                  <ThemeText style={[st.fundStatLabel, { color: "#966D44" }]}>
                    Spent from Fund
                  </ThemeText>
                  <ThemeText
                    style={[st.fundStatValue, { color: "#9B6128" }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {money(fundSpent, currency)}
                  </ThemeText>
                  <ThemeText style={[st.hint, { color: "#A57B50" }]}>
                    Used for purchases
                  </ThemeText>
                </ThemeView>
                <ThemeView style={[st.fundStatCard, { backgroundColor: "#DFF4EE" }]}>
                  <ThemeIonicons name="wallet-outline" size={20} color="#16877F" />
                  <ThemeText style={[st.fundStatLabel, { color: "#176C62" }]}>
                    Fund Balance
                  </ThemeText>
                  <ThemeText
                    style={[
                      st.fundStatValue,
                      { color: fundAvailable < 0 ? "#B94F69" : "#176C62" },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {money(fundAvailable, currency)}
                  </ThemeText>
                  <ThemeText style={[st.hint, { color: "#527D72" }]}>
                    Available to spend
                  </ThemeText>
                </ThemeView>
              </ThemeView>
              {canEdit && (
                <ThemePressable
                  accessibilityRole="button"
                  accessibilityLabel="Add money to group trip fund"
                  onPress={() => {
                    setContributor(userId || members[0]?.user_id || "");
                    setContribAmount("");
                    setContribNote("");
                    setModal("contribution");
                  }}
                  style={st.addFundButton}
                >
                  <ThemeIonicons
                    name="add-circle-outline"
                    size={18}
                    color="#16877F"
                  />
                  <ThemeText style={st.addFundText}>Add Money to Fund</ThemeText>
                </ThemePressable>
              )}
              <ThemeView style={st.fundHistoryArea}>
                <ThemeView style={st.sectionHead}>
                  <ThemeView style={st.line}>
                    <ThemeIonicons name="time-outline" color="#16877F" size={18} />
                    <ThemeText style={[st.sectionTitle, { fontSize: 14 }]}>
                      Fund History
                    </ThemeText>
                  </ThemeView>
                  {contributions.length > 3 && (
                    <ThemePressable
                      accessibilityRole="button"
                      onPress={() => setShowFundHistory((v) => !v)}
                    >
                      <ThemeText style={[st.smallButtonText, { color: "#018ABE" }]}>
                        {showFundHistory ? "Show less" : "View history"}
                      </ThemeText>
                    </ThemePressable>
                  )}
                </ThemeView>
                {!contributions.length ? (
                  <ThemeText style={st.empty}>
                    No money added to the group fund yet.
                  </ThemeText>
                ) : (
                  (showFundHistory
                    ? contributions
                    : contributions.slice(0, 3)
                  ).map((c) => (
                    <ThemeView key={c.id} style={st.fundHistoryEntry}>
                      <ThemeView style={{ flex: 1, minWidth: 0 }}>
                        <ThemeText style={st.entryTitle}>
                          {memberName(c.user_id)}
                        </ThemeText>
                        <ThemeText style={st.hint}>
                          {fdate(c.paid_at.slice(0, 10))}
                          {c.note ? ` · ${c.note}` : ""}
                        </ThemeText>
                      </ThemeView>
                      <ThemeText style={[st.amountText, { color: "#16877F" }]}>
                        +{money(Number(c.amount), currency)}
                      </ThemeText>
                      {canEdit && (
                        <ThemePressable
                          accessibilityLabel={`Delete contribution by ${memberName(
                            c.user_id
                          )}`}
                          onPress={() => {
                            setDeleting({ kind: "contribution", id: c.id });
                            setModal("confirm");
                          }}
                        >
                          <ThemeIonicons
                            name="trash-outline"
                            color="#C85E76"
                            size={18}
                          />
                        </ThemePressable>
                      )}
                    </ThemeView>
                  ))
                )}
              </ThemeView>
              {fundAvailable < 0 && (
                <ThemeText
                  style={[st.hint, { color: "#B94F69", fontWeight: "700" }]}
                >
                  Warning: recorded fund spending exceeds recorded
                  contributions.
                </ThemeText>
              )}
              <ThemeText style={[st.hint, { marginTop: 7 }]}>
                Fund Balance = money added minus group-fund purchases. Fund
                payments are not repayments between members.
              </ThemeText>
            </ThemeView>
          </>
        )}
      </ThemeView>
      {!canEdit && (
        <ThemeText style={st.hint}>
          You can view this budget. Only confirmed admins and editors can make
          changes.
        </ThemeText>
      )}
      <Modal
        visible={modal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) setModal(null);
        }}
      >
        <ThemeView style={st.overlay}>
          <ThemeView
            style={[
              st.dialog,
              { maxWidth: modal === "expense" ? 690 : 530, maxHeight: "92%" },
            ]}
          >
            <ThemeScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 20 }}
              style={{ maxHeight: viewportWidth < 600 ? 600 : 740 }}
            >
              <ThemeView style={st.sectionHead}>
                <ThemeText style={st.dialogTitle}>
                  {modal === "expense"
                    ? editing
                      ? "Edit expense"
                      : "New expense"
                    : modal === "contribution"
                    ? "Add contribution"
                    : modal === "settlement"
                    ? "Record reimbursement"
                    : modal === "confirm"
                    ? deleting?.kind === "expense"
                      ? "Delete Expense?"
                      : deleting?.kind === "settlement"
                      ? "Remove Repayment?"
                      : "Remove Contribution?"
                    : notice.title}
                </ThemeText>
                <ThemePressable disabled={saving} onPress={() => setModal(null)}>
                  <ThemeIonicons
                    name="close-circle-outline"
                    color={MUTED}
                    size={26}
                  />
                </ThemePressable>
              </ThemeView>
              {modal === "expense" && (
                <>
                  {field(
                    "Expense name",
                    draft.title,
                    (t) => setDraft((d) => ({ ...d, title: t })),
                    "e.g. Hotel booking"
                  )}
                  {field(
                    `Amount (${currency})`,
                    draft.amount,
                    (t) => setDraft((d) => ({ ...d, amount: t })),
                    "0.00",
                    "decimal-pad"
                  )}
                  <ThemeText style={st.fieldLabel}>Category</ThemeText>
                  <ThemeView style={st.chips}>
                    {CATEGORIES.map((c) => (
                      <ThemePressable
                        key={c.name}
                        onPress={() =>
                          setDraft((d) => ({ ...d, category: c.name }))
                        }
                        style={[
                          st.chip,
                          {
                            backgroundColor:
                              draft.category === c.name ? c.light : "#F2F6F9",
                            borderColor:
                              draft.category === c.name
                                ? c.color
                                : "transparent",
                          },
                        ]}
                      >
                        <ThemeText
                          style={{
                            color: draft.category === c.name ? c.color : BLUE,
                            fontSize: 12,
                            fontWeight: "700",
                          }}
                        >
                          {c.name}
                        </ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeView>
                  <ThemeText style={st.fieldLabel}>Expense date</ThemeText>
                  <ThemePressable
                    onPress={() => setDatePickerOpen((v) => !v)}
                    style={[
                      st.input,
                      {
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 12,
                      },
                    ]}
                  >
                    <ThemeText
                      style={{ color: NAVY, fontFamily: "Poppins_500Medium" }}
                    >
                      {fdate(draft.date)}
                    </ThemeText>
                    <ThemeIonicons name="calendar-outline" size={20} color={BLUE} />
                  </ThemePressable>
                  {datePickerOpen && (
                    <ThemeView
                      style={{
                        backgroundColor: "#EAF5FA",
                        borderRadius: 16,
                        padding: 12,
                        marginBottom: 16,
                      }}
                    >
                      <ThemeView
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 12,
                        }}
                      >
                        <ThemePressable
                          onPress={() =>
                            setDateMonth(
                              (d) =>
                                new Date(d.getFullYear(), d.getMonth() - 1, 1)
                            )
                          }
                        >
                          <ThemeIonicons
                            name="chevron-back"
                            size={22}
                            color={BLUE}
                          />
                        </ThemePressable>
                        <ThemeText style={st.sectionTitle}>
                          {dateMonth.toLocaleDateString("en-US", {
                            month: "long",
                            year: "numeric",
                          })}
                        </ThemeText>
                        <ThemePressable
                          onPress={() =>
                            setDateMonth(
                              (d) =>
                                new Date(d.getFullYear(), d.getMonth() + 1, 1)
                            )
                          }
                        >
                          <ThemeIonicons
                            name="chevron-forward"
                            size={22}
                            color={BLUE}
                          />
                        </ThemePressable>
                      </ThemeView>
                      <ThemeView style={{ flexDirection: "row" }}>
                        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                          <ThemeText
                            key={i}
                            style={{
                              width: "14.2857%",
                              textAlign: "center",
                              color: MUTED,
                              fontSize: 11,
                            }}
                          >
                            {d}
                          </ThemeText>
                        ))}
                      </ThemeView>
                      <ThemeView style={{ flexDirection: "row", flexWrap: "wrap" }}>
                        {Array.from(
                          {
                            length:
                              Math.ceil(
                                (new Date(
                                  dateMonth.getFullYear(),
                                  dateMonth.getMonth(),
                                  1
                                ).getDay() +
                                  new Date(
                                    dateMonth.getFullYear(),
                                    dateMonth.getMonth() + 1,
                                    0
                                  ).getDate()) /
                                  7
                              ) * 7,
                          },
                          (_, i) => {
                            const dt = new Date(
                              dateMonth.getFullYear(),
                              dateMonth.getMonth(),
                              i -
                                new Date(
                                  dateMonth.getFullYear(),
                                  dateMonth.getMonth(),
                                  1
                                ).getDay() +
                                1,
                              12
                            );
                            const key = `${dt.getFullYear()}-${String(
                              dt.getMonth() + 1
                            ).padStart(2, "0")}-${String(dt.getDate()).padStart(
                              2,
                              "0"
                            )}`;
                            const active = key === draft.date;
                            return (
                              <ThemePressable
                                key={i}
                                onPress={() => {
                                  setDraft((d) => ({ ...d, date: key }));
                                  setDatePickerOpen(false);
                                }}
                                style={{
                                  width: "14.2857%",
                                  height: 38,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  borderRadius: 10,
                                  backgroundColor: active
                                    ? BLUE
                                    : "transparent",
                                }}
                              >
                                <ThemeText
                                  style={{
                                    color: active
                                      ? "white"
                                      : dt.getMonth() === dateMonth.getMonth()
                                      ? NAVY
                                      : "#AABAC6",
                                    fontSize: 12,
                                    fontWeight: active ? "700" : "500",
                                  }}
                                >
                                  {dt.getDate()}
                                </ThemeText>
                              </ThemePressable>
                            );
                          }
                        )}
                      </ThemeView>
                    </ThemeView>
                  )}
                  <ThemeText style={st.fieldLabel}>Payment source</ThemeText>
                  <ThemeView style={st.chips}>
                    {(["personal", "group_fund"] as const).map((source) => (
                      <ThemePressable
                        key={source}
                        onPress={() =>
                          setDraft((d) => ({ ...d, fundingSource: source }))
                        }
                        style={[
                          st.chip,
                          draft.fundingSource === source && st.chipSelected,
                        ]}
                      >
                        <ThemeText style={st.chipText}>
                          {source === "personal"
                            ? "Member's personal money"
                            : "Shared group fund"}
                        </ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeView>
                  <ThemeText style={[st.hint, { marginBottom: 12 }]}>
                    {draft.fundingSource === "group_fund"
                      ? "This expense reduces the group fund, not anyone's personal reimbursement balance."
                      : "Personal payers receive credit for what they paid."}
                  </ThemeText>
                  {draft.fundingSource === "personal" && (
                    <>
                      <ThemeText style={st.fieldLabel}>
                        Paid by (select multiple)
                      </ThemeText>
                      <ThemeText style={[st.hint, { marginBottom: 9 }]}>
                        When several members paid, Plannerly divides the payment
                        equally among the selected payers.
                      </ThemeText>
                      <ThemeView style={st.chips}>
                        {members.map((m) => (
                          <ThemePressable
                            key={m.user_id}
                            onPress={() =>
                              setDraft((d) => ({
                                ...d,
                                payers: d.payers.includes(m.user_id)
                                  ? d.payers.filter((id) => id !== m.user_id)
                                  : [...d.payers, m.user_id],
                              }))
                            }
                            style={[
                              st.chip,
                              draft.payers.includes(m.user_id) &&
                                st.chipSelected,
                            ]}
                          >
                            <ThemeIonicons
                              name={
                                draft.payers.includes(m.user_id)
                                  ? "checkmark-circle"
                                  : "ellipse-outline"
                              }
                              color={
                                draft.payers.includes(m.user_id)
                                  ? "#168D82"
                                  : MUTED
                              }
                              size={16}
                            />
                            <ThemeText style={st.chipText}>
                              {memberName(m.user_id)}
                            </ThemeText>
                          </ThemePressable>
                        ))}
                      </ThemeView>
                    </>
                  )}
                  <ThemeText style={st.fieldLabel}>Split expense</ThemeText>
                  <ThemeView style={st.chips}>
                    {(["equal", "individual"] as const).map((t) => (
                      <ThemePressable
                        key={t}
                        onPress={() =>
                          setDraft((d) => ({
                            ...d,
                            splitType: t,
                            selected:
                              t === "individual"
                                ? [d.selected[0] || d.paidBy]
                                : d.selected,
                          }))
                        }
                        style={[
                          st.chip,
                          draft.splitType === t && st.chipSelected,
                        ]}
                      >
                        <ThemeText style={st.chipText}>
                          {t === "equal" ? "Split equally" : "Individual"}
                        </ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeView>
                  <ThemeText style={st.fieldLabel}>
                    {draft.splitType === "equal"
                      ? "Share between members"
                      : "Expense belongs to"}
                  </ThemeText>
                  <ThemeView style={st.chips}>
                    {members.map((m) => {
                      const active = draft.selected.includes(m.user_id);
                      return (
                        <ThemePressable
                          key={m.user_id}
                          onPress={() =>
                            setDraft((d) => ({
                              ...d,
                              selected:
                                d.splitType === "individual"
                                  ? [m.user_id]
                                  : active
                                  ? d.selected.filter((x) => x !== m.user_id)
                                  : [...d.selected, m.user_id],
                            }))
                          }
                          style={[st.chip, active && st.chipSelected]}
                        >
                          <ThemeIonicons
                            name={
                              active ? "checkmark-circle" : "ellipse-outline"
                            }
                            color={active ? "#188D82" : MUTED}
                            size={15}
                          />
                          <ThemeText style={st.chipText}>
                            {memberName(m.user_id)}
                          </ThemeText>
                        </ThemePressable>
                      );
                    })}
                  </ThemeView>
                  {field(
                    "Notes (optional)",
                    draft.note,
                    (t) => setDraft((d) => ({ ...d, note: t })),
                    "Add context for your group",
                    "default",
                    true
                  )}
                  <ThemePressable
                    disabled={saving}
                    style={st.primary}
                    onPress={() => void saveExpense()}
                  >
                    <ThemeText style={st.primaryText}>
                      {saving
                        ? "Saving..."
                        : editing
                        ? "Save changes"
                        : "Add expense"}
                    </ThemeText>
                  </ThemePressable>
                </>
              )}
              {modal === "settlement" && (
                <>
                  <ThemeText style={st.fieldLabel}>Expense being reimbursed</ThemeText>
                  <ThemeView style={st.chips}>
                    {expenses
                      .filter((e) => e.funding_source === "personal")
                      .map((e) => (
                        <ThemePressable
                          key={e.id}
                          accessibilityRole="button"
                          onPress={() => setSettleExpense(e.id)}
                          style={[
                            st.chip,
                            settleExpense === e.id && st.chipSelected,
                          ]}
                        >
                          <ThemeText style={st.chipText}>
                            {e.title} · {money(Number(e.amount), currency)}
                          </ThemeText>
                        </ThemePressable>
                      ))}
                  </ThemeView>
                  {!expenses.some((e) => e.funding_source === "personal") && (
                    <ThemeText style={st.hint}>
                      Add a personal expense before recording a reimbursement.
                    </ThemeText>
                  )}
                  <ThemeText style={st.fieldLabel}>Reimbursement sent by</ThemeText>
                  <ThemeView style={st.chips}>
                    {members.map((m) => (
                      <ThemePressable
                        key={m.user_id}
                        onPress={() => setSettleFrom(m.user_id)}
                        style={[
                          st.chip,
                          settleFrom === m.user_id && st.chipSelected,
                        ]}
                      >
                        <ThemeText style={st.chipText}>{memberName(m.user_id)}</ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeView>
                  <ThemeText style={st.fieldLabel}>Received by</ThemeText>
                  <ThemeView style={st.chips}>
                    {members.map((m) => (
                      <ThemePressable
                        key={m.user_id}
                        onPress={() => setSettleTo(m.user_id)}
                        style={[
                          st.chip,
                          settleTo === m.user_id && st.chipSelected,
                        ]}
                      >
                        <ThemeText style={st.chipText}>{memberName(m.user_id)}</ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeView>
                  {field(
                    `Amount (${currency})`,
                    settleAmount,
                    setSettleAmount,
                    "0.00",
                    "decimal-pad"
                  )}
                  {field(
                    "Note (optional)",
                    settleNote,
                    setSettleNote,
                    "e.g. Dinner reimbursement"
                  )}
                  <ThemeText style={[st.hint, { marginBottom: 12 }]}>
                    Only record money actually transferred. The amount cannot
                    exceed what this member owes for the selected expense. Older
                    reimbursements remain unlinked.
                  </ThemeText>
                  <ThemePressable
                    disabled={saving}
                    style={st.primary}
                    onPress={() => void saveSettlement()}
                  >
                    <ThemeText style={st.primaryText}>
                      {saving ? "Saving..." : "Record reimbursement"}
                    </ThemeText>
                  </ThemePressable>
                </>
              )}
              {modal === "contribution" && (
                <>
                  <ThemeText style={st.fieldLabel}>Contributed by</ThemeText>
                  <ThemeView style={st.chips}>
                    {members.map((m) => (
                      <ThemePressable
                        key={m.user_id}
                        onPress={() => setContributor(m.user_id)}
                        style={[
                          st.chip,
                          contributor === m.user_id && st.chipSelected,
                        ]}
                      >
                        <ThemeText style={st.chipText}>{memberName(m.user_id)}</ThemeText>
                      </ThemePressable>
                    ))}
                  </ThemeView>
                  {field(
                    `Contribution (${currency})`,
                    contribAmount,
                    setContribAmount,
                    "0.00",
                    "decimal-pad"
                  )}
                  {field(
                    "Note (optional)",
                    contribNote,
                    setContribNote,
                    "e.g. Initial contribution"
                  )}
                  <ThemePressable
                    disabled={saving}
                    style={st.primary}
                    onPress={() => void saveContribution()}
                  >
                    <ThemeText style={st.primaryText}>
                      {saving ? "Saving..." : "Record contribution"}
                    </ThemeText>
                  </ThemePressable>
                </>
              )}
              {modal === "confirm" && (
                <>
                  <ThemeView
                    style={{
                      backgroundColor: "#FFF2F0",
                      borderRadius: 14,
                      padding: 14,
                      marginBottom: 12,
                      flexDirection: "row",
                      gap: 10,
                      alignItems: "flex-start",
                    }}
                  >
                    <ThemeIonicons
                      name="alert-circle-outline"
                      size={22}
                      color="#B94F69"
                    />
                    <ThemeView style={{ flex: 1 }}>
                      <ThemeText style={st.entryTitle}>
                        {deleting?.kind === "expense"
                          ? expenses.find((e) => e.id === deleting.id)?.title ||
                            "Selected expense"
                          : deleting?.kind === "settlement"
                          ? "Selected repayment"
                          : "Selected fund contribution"}
                      </ThemeText>
                      <ThemeText style={[st.hint, { marginTop: 5 }]}>
                        {deleting?.kind === "expense"
                          ? "Deleting this expense will update your trip spending and member balances. If repayments were recorded for it, review those first in Outstanding Balance → Reimbursement History."
                          : deleting?.kind === "settlement"
                          ? "Removing this repayment record will update what members still owe. Only remove a test or incorrect record; do not erase a real payment without resolving it."
                          : "Removing this contribution will reduce the amount recorded in the Group Trip Fund."}
                      </ThemeText>
                    </ThemeView>
                  </ThemeView>
                  <ThemeView style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                    <ThemePressable
                      disabled={saving}
                      onPress={() => {
                        setDeleting(null);
                        setModal(null);
                      }}
                      style={[
                        st.primary,
                        { flex: 1, backgroundColor: "#EDF3F7" },
                      ]}
                    >
                      <ThemeText style={[st.primaryText, { color: BLUE }]}>
                        Cancel
                      </ThemeText>
                    </ThemePressable>
                    <ThemePressable
                      disabled={saving}
                      style={[
                        st.primary,
                        {
                          flex: 1,
                          backgroundColor: "#B94F69",
                          opacity: saving ? 0.65 : 1,
                        },
                      ]}
                      onPress={() => void confirmDelete()}
                    >
                      {saving ? (
                        <ThemeActivityIndicator color="#FFFFFF" />
                      ) : (
                        <ThemeText style={st.primaryText}>Yes, Delete</ThemeText>
                      )}
                    </ThemePressable>
                  </ThemeView>
                </>
              )}
              {modal === "notice" && (
                <>
                  <ThemeView style={{ alignItems: "center", marginBottom: 14 }}>
                    <ThemeView
                      style={{
                        width: 54,
                        height: 54,
                        borderRadius: 27,
                        backgroundColor:
                          noticeKind === "success" ? "#E0F5EF" : "#EAF5FA",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <ThemeIonicons
                        name={
                          noticeKind === "success"
                            ? "checkmark-circle-outline"
                            : "information-circle-outline"
                        }
                        size={30}
                        color={noticeKind === "success" ? "#16877F" : BLUE}
                      />
                    </ThemeView>
                  </ThemeView>
                  <ThemeText
                    style={[st.body, { textAlign: "center", marginBottom: 12 }]}
                  >
                    {notice.message}
                  </ThemeText>
                  <ThemePressable style={st.primary} onPress={() => setModal(null)}>
                    <ThemeText style={st.primaryText}>Okay</ThemeText>
                  </ThemePressable>
                </>
              )}
            </ThemeScrollView>
          </ThemeView>
        </ThemeView>
      </Modal>
    </ThemeView>
  );
}
const st = StyleSheet.create({
  collapsibleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 42,
    paddingVertical: 3,
  },
  sectionInner: { gap: 4, paddingTop: 10 },
  memberFigures: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  memberFigure: {
    flexGrow: 1,
    flexBasis: 110,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  figureLabel: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 9,
    letterSpacing: 0.4,
    color: "#607D91",
  },
  figureValue: {
    fontFamily: "Poppins_700Bold",
    fontSize: 13,
    color: "#163D64",
  },
  spendingCategoryCard: {
    backgroundColor: "#F7FAFC",
    borderRadius: 13,
    padding: 12,
    marginTop: 9,
  },
  memberPaymentCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    padding: 12,
    marginTop: 9,
    gap: 9,
  },
  paymentStatus: {
    alignSelf: "flex-start",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  paymentStatusText: { fontFamily: "Poppins_600SemiBold", fontSize: 10 },
  outstandingArea: {
    backgroundColor: "#F1F6FA",
    borderRadius: 15,
    padding: 12,
    marginTop: 6,
    gap: 5,
  },
  suggestedArea: {
    backgroundColor: "#FFFFFF",
    borderRadius: 11,
    padding: 10,
    marginTop: 5,
  },
  repaymentButton: {
    width: "100%",
    alignSelf: "stretch",
    justifyContent: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(22,135,127,0.09)",
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginTop: 8,
  },
  repaymentButtonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#16877F",
  },
  historyArea: {
    backgroundColor: "#F5FAFD",
    borderRadius: 15,
    padding: 12,
    marginTop: 13,
    gap: 7,
  },
  historyEntry: {
    backgroundColor: "#FFFFFF",
    flexWrap: "wrap",
    borderRadius: 11,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  fundStatsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 10,
  },
  fundStatCard: { flex: 1, minWidth: 0, borderRadius: 14, padding: 12, gap: 5 },
  fundStatLabel: { fontFamily: "Poppins_500Medium", fontSize: 11 },
  fundStatValue: { fontFamily: "Poppins_700Bold", fontSize: 16 },
  fundHistoryArea: {
    backgroundColor: "#F1F9F7",
    borderRadius: 15,
    padding: 12,
    marginTop: 13,
    gap: 5,
  },
  fundHistoryEntry: {
    backgroundColor: "#FFFFFF",
    borderRadius: 11,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  addExpenseButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#018ABE",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    flexShrink: 0,
  },
  addExpenseText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: "#FFFFFF",
  },
  balanceIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  fundSummary: {
    backgroundColor: "#FFF5E9",
    borderRadius: 15,
    padding: 16,
    marginTop: 7,
    marginBottom: 9,
    gap: 3,
  },
  fundAmount: { fontFamily: "Poppins_700Bold", fontSize: 25, color: "#9D6229" },
  addFundButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#E4F4F1",
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  addFundText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#16877F",
  },
  recordPaymentButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-end",
    gap: 7,
    backgroundColor: "#F0F8F6",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexShrink: 0,
  },
  recordPaymentButtonMobile: {
    alignSelf: "center",
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 3,
    flexShrink: 0,
  },
  recordPaymentText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#087B79",
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 2,
  },
  headingIcon: { padding: 12, borderRadius: 16, backgroundColor: "#DDF5F0" },
  eyebrow: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    letterSpacing: 1.4,
    color: "#168D9D",
  },
  title: { fontFamily: "Poppins_700Bold", fontSize: 22, color: NAVY },
  hint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: MUTED,
    marginTop: 2,
  },
  body: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: BLUE,
    lineHeight: 19,
  },
  hero: {
    backgroundColor: "#163D64",
    borderRadius: 23,
    padding: 22,
    overflow: "hidden",
  },
  heroDecor: {
    position: "absolute",
    width: 170,
    height: 170,
    borderRadius: 90,
    backgroundColor: "#25557B",
    right: -80,
    top: -85,
  },
  heroLabel: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    color: "#C9E1EF",
    letterSpacing: 1.3,
  },
  heroAmount: {
    fontFamily: "Poppins_700Bold",
    fontSize: 30,
    color: "white",
    marginVertical: 8,
  },
  heroRow: { flexDirection: "row", justifyContent: "space-between" },
  heroSmall: {
    fontSize: 11,
    color: "#D9E8F2",
    fontFamily: "Poppins_500Medium",
  },
  track: {
    height: 9,
    borderRadius: 10,
    backgroundColor: "#476B87",
    overflow: "hidden",
    marginTop: 12,
  },
  fill: { height: "100%", borderRadius: 10 },
  heroRemaining: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    marginTop: 10,
  },
  twoCols: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, borderRadius: 18, padding: 14, gap: 5, minWidth: 0 },
  statLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    color: "#52716F",
  },
  statNumber: { fontFamily: "Poppins_700Bold", fontSize: 16 },
  panel: { backgroundColor: "white", padding: 17, borderRadius: 20, gap: 3 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 7,
  },
  sectionTitle: { fontFamily: "Poppins_700Bold", fontSize: 16, color: NAVY },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 10 },
  amountText: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: NAVY },
  empty: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: MUTED,
    paddingVertical: 15,
    lineHeight: 19,
  },
  smallButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 3,
  },
  smallButtonText: { fontFamily: "Poppins_600SemiBold", fontSize: 11 },
  entry: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2F5",
  },
  entryIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  entryTitle: { fontFamily: "Poppins_600SemiBold", fontSize: 12, color: NAVY },
  entryAmount: {
    fontFamily: "Poppins_700Bold",
    fontSize: 12,
    color: NAVY,
    flexShrink: 1,
  },
  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#EFF2F5",
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "#F0EDFC",
    alignItems: "center",
    justifyContent: "center",
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,20,44,.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  dialog: {
    backgroundColor: "#FFF",
    borderRadius: 24,
    width: "100%",
    maxWidth: 530,
    overflow: "hidden",
  },
  dialogTitle: {
    fontFamily: "Poppins_700Bold",
    fontSize: 19,
    color: NAVY,
    flex: 1,
  },
  fieldLabel: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: BLUE,
    marginBottom: 7,
  },
  input: {
    backgroundColor: BG,
    borderRadius: 12,
    padding: 12,
    color: NAVY,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    borderWidth: 1,
    borderColor: "#D9E7ED",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 14 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 8,
    backgroundColor: "#F2F6F9",
  },
  chipSelected: { backgroundColor: "#DDF5F0", borderColor: "#62BDAF" },
  chipText: { fontFamily: "Poppins_500Medium", fontSize: 11, color: BLUE },
  primary: {
    backgroundColor: "#018ABE",
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    marginTop: 6,
  },
  primaryText: { fontFamily: "Poppins_700Bold", color: "white", fontSize: 13 },
});
