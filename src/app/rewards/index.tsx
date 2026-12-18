import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { useLifecycleStyles } from '@/components/b2b/lifecycleStyles';
import { MotionPressable, ScreenEntrance, Stagger } from '@/components/b2b/motion';
import { errorMessage, formatDate, useApiMutation, useApiQuery } from '@/data/api';
import {
  loyaltyTierLabels,
  type ApiRewardTransaction,
  type LoyaltyPayload,
} from '@/data/business';
import { useAuth } from '@/state/AuthContext';
import { useTheme } from '@/state/ThemeContext';

type RewardTransaction = ApiRewardTransaction & { referenceType?: string | null };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const transactionLabels: Record<RewardTransaction['type'], string> = {
  EARNED: 'اكتساب',
  REDEEMED: 'استبدال',
  EXPIRED: 'انتهاء',
  ADJUSTED: 'تعديل',
};

function parsePoints(value: string): number | null {
  const normalized = value.replace(/[^0-9]/g, '');
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export default function RewardsScreen() {
  const s = useLifecycleStyles();
  const { colors } = useTheme();
  const { hasPermission } = useAuth();
  const canAwardPoints = hasPermission('platform.admin');
  const query = useApiQuery<LoyaltyPayload>('/api/loyalty');
  const redeemMutation = useApiMutation<LoyaltyPayload>();
  const earnMutation = useApiMutation<LoyaltyPayload>();

  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [earnAccountId, setEarnAccountId] = useState('');
  const [earnPoints, setEarnPoints] = useState('');
  const [earnReason, setEarnReason] = useState('');
  const [earnNotice, setEarnNotice] = useState<string | null>(null);

  const loyalty = query.data?.loyalty;
  const transactions = (loyalty?.transactions ?? []) as RewardTransaction[];

  const redeem = async () => {
    setNotice(null);
    const value = parsePoints(points);
    if (value === null) {
      setNotice('أدخل عدد نقاط صحيحًا.');
      return;
    }
    if (reason.trim().length < 3) {
      setNotice('أدخل سبب الاستبدال (3 أحرف على الأقل).');
      return;
    }
    try {
      await redeemMutation.mutateAsync({
        path: '/api/loyalty/redeem',
        method: 'POST',
        body: { points: value, reason: reason.trim() },
      });
      setPoints('');
      setReason('');
      setNotice('تم استبدال النقاط بنجاح.');
    } catch {
      setNotice(errorMessage(redeemMutation.error));
    }
  };

  const awardPoints = async () => {
    setEarnNotice(null);
    if (!UUID_PATTERN.test(earnAccountId.trim())) {
      setEarnNotice('أدخل معرّف الحساب بصيغة UUID صحيحة.');
      return;
    }
    const value = parsePoints(earnPoints);
    if (value === null) {
      setEarnNotice('أدخل عدد نقاط صحيحًا.');
      return;
    }
    if (earnReason.trim().length < 3) {
      setEarnNotice('أدخل سبب الاكتساب (3 أحرف على الأقل).');
      return;
    }
    try {
      await earnMutation.mutateAsync({
        path: '/api/admin/loyalty/earn',
        method: 'POST',
        body: {
          accountId: earnAccountId.trim(),
          points: value,
          reason: earnReason.trim(),
          idempotencyKey: `admin-earn:${earnAccountId.trim()}:${value}:${earnReason.trim()}`,
        },
      });
      setEarnPoints('');
      setEarnReason('');
      setEarnNotice('تم اكتساب النقاط وتحديث المستوى بنجاح.');
    } catch {
      setEarnNotice(errorMessage(earnMutation.error));
    }
  };

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <AppHeader active="rewards" />
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={s.content}>
          <View style={s.headingRow}>
            <View style={s.headingCopy}>
              <Text style={s.kicker}>Rewards & loyalty</Text>
              <Text style={s.pageTitle}>المكافآت والولاء</Text>
              <Text style={s.pageSubtitle}>تابع رصيد نقاطك ومستواك، واستبدل نقاطك مقابل مزايا المنصة.</Text>
            </View>
          </View>

          <ApiFeedback
            loading={query.isLoading}
            error={query.error}
            empty={!query.isLoading && !loyalty}
            emptyTitle="لا يوجد حساب مكافآت"
            emptyBody="سيتم إنشاء حساب المكافآت عند أول تفاعل مع نقاط الولاء."
            onRetry={() => { void query.refetch(); }}
          />

          {loyalty ? (
            <View style={s.metricGrid}>
              <View style={s.metricCard}>
                <Text style={s.metricValue}>{loyalty.pointsBalance}</Text>
                <Text style={s.metricLabel}>الرصيد المتاح</Text>
              </View>
              <View style={s.metricCard}>
                <Text style={s.metricValue}>{loyalty.lifetimePoints}</Text>
                <Text style={s.metricLabel}>إجمالي النقاط المكتسبة</Text>
              </View>
              <View style={s.metricCard}>
                <Text style={s.metricValue}>{loyaltyTierLabels[loyalty.tier] ?? loyalty.tier}</Text>
                <Text style={s.metricLabel}>المستوى الحالي</Text>
              </View>
            </View>
          ) : null}

          <View style={s.grid}>
            <View style={s.gridWide}>
              <View style={s.mainColumn}>
                <View style={s.panel}>
                  <Text style={s.panelTitle}>سجل النقاط</Text>
                  <View style={s.list}>
                    {transactions.map((item, index) => (
                      <Stagger key={item.id} index={index} baseDelay={50} step={20} translateY={6}>
                        <View style={s.row}>
                          <View style={s.rowTop}>
                            <View style={s.rowCopy}>
                              <Text style={s.rowTitle}>
                                {item.points > 0 ? '+' : ''}{item.points} نقطة · {transactionLabels[item.type] ?? item.type}
                              </Text>
                              <Text style={s.rowMeta}>{item.reason}</Text>
                            </View>
                            <Text style={s.rowMeta}>{formatDate(item.createdAt)}</Text>
                          </View>
                          {item.referenceType ? <Text style={s.fieldHint}>المرجع: {item.referenceType}</Text> : null}
                        </View>
                      </Stagger>
                    ))}
                  </View>
                </View>
              </View>

              <View style={s.sideColumn}>
                <View style={s.panel}>
                  <Text style={s.panelTitle}>استبدال النقاط</Text>
                  <Text style={s.panelHint}>استبدل نقاطك مقابل مزايا أو خدمات داخل المنصة. تتم العملية فورًا بعد التحقق من الرصيد.</Text>
                  <TextInput
                    accessibilityLabel="عدد النقاط"
                    value={points}
                    onChangeText={setPoints}
                    placeholder="عدد النقاط"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    style={s.input}
                    textAlign="right"
                  />
                  <TextInput
                    accessibilityLabel="سبب الاستبدال"
                    value={reason}
                    onChangeText={setReason}
                    placeholder="سبب الاستبدال"
                    placeholderTextColor={colors.textMuted}
                    style={s.input}
                    textAlign="right"
                  />
                  {notice ? <Text style={s.fieldHint}>{notice}</Text> : null}
                  <View style={s.buttonRow}>
                    <MotionPressable accessibilityRole="button" style={s.primaryButton} onPress={() => { void redeem(); }} disabled={redeemMutation.isPending}>
                      <Text style={s.primaryButtonText}>{redeemMutation.isPending ? 'جارٍ الاستبدال...' : 'استبدال النقاط'}</Text>
                    </MotionPressable>
                  </View>
                </View>

                {canAwardPoints ? (
                  <View style={[s.panel, { marginTop: 12 }]}>
                    <Text style={s.panelTitle}>منح نقاط ولاء</Text>
                    <Text style={s.panelHint}>خيار إداري لتسجيل اكتساب النقاط بعد تحقق العملية التجارية. الطلبات المكررة بنفس السبب والمعرّف لا تضيف نقاطًا مضاعفة.</Text>
                    <TextInput
                      accessibilityLabel="معرّف الحساب"
                      value={earnAccountId}
                      onChangeText={setEarnAccountId}
                      placeholder="معرّف الحساب (UUID)"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      style={s.input}
                      textAlign="right"
                    />
                    <TextInput
                      accessibilityLabel="عدد النقاط المكتسبة"
                      value={earnPoints}
                      onChangeText={setEarnPoints}
                      placeholder="عدد النقاط"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                      style={s.input}
                      textAlign="right"
                    />
                    <TextInput
                      accessibilityLabel="سبب الاكتساب"
                      value={earnReason}
                      onChangeText={setEarnReason}
                      placeholder="سبب الاكتساب"
                      placeholderTextColor={colors.textMuted}
                      style={s.input}
                      textAlign="right"
                    />
                    {earnNotice ? <Text style={s.fieldHint}>{earnNotice}</Text> : null}
                    <View style={s.buttonRow}>
                      <MotionPressable accessibilityRole="button" style={s.primaryButton} onPress={() => { void awardPoints(); }} disabled={earnMutation.isPending}>
                        <Text style={s.primaryButtonText}>{earnMutation.isPending ? 'جارٍ المنح...' : 'منح النقاط'}</Text>
                      </MotionPressable>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}
