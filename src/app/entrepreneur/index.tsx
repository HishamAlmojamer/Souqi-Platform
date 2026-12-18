import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { lifecycleStyles as s } from '@/components/b2b/lifecycleStyles';
import { MotionPressable, ScreenEntrance, Stagger } from '@/components/b2b/motion';
import { formatDate, formatMoney, errorMessage, useApiMutation, useApiQuery } from '@/data/api';
import type { ApiEntrepreneurPlan, ApiEntrepreneurResource } from '@/data/marketplace';

type ResourcesPayload = { resources: ApiEntrepreneurResource[] };
type PlansPayload = { plans: ApiEntrepreneurPlan[] };

export default function EntrepreneurScreen() {
  const resourcesQuery = useApiQuery<ResourcesPayload>('/api/entrepreneur/resources');
  const plansQuery = useApiQuery<PlansPayload>('/api/entrepreneur/plans');
  const mutation = useApiMutation();
  const [title, setTitle] = useState('');
  const [industryCode, setIndustryCode] = useState('');
  const [budget, setBudget] = useState('');
  const [launchDate, setLaunchDate] = useState('');
  const [goals, setGoals] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const resources = resourcesQuery.data?.resources ?? [];
  const plans = plansQuery.data?.plans ?? [];

  const createPlan = async () => {
    setNotice(null);
    if (title.trim().length < 2) {
      setNotice('أدخل عنوانًا واضحًا لخطة الإطلاق.');
      return;
    }
    const items = goals.split('\n').map((line) => line.trim()).filter(Boolean);
    const parseDate = (value: string) => {
      if (!value.trim()) return null;
      const date = new Date(`${value.trim()}T00:00:00.000Z`);
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    };
    const budgetNumber = Number(budget.replace(/[^0-9.]/g, ''));
    try {
      await mutation.mutateAsync({
        path: '/api/entrepreneur/plans',
        method: 'POST',
        body: {
          title: title.trim(),
          industryCode: industryCode.trim() || null,
          targetLaunchDate: parseDate(launchDate),
          estimatedBudgetCents: Number.isFinite(budgetNumber) && budgetNumber > 0 ? Math.round(budgetNumber * 100) : null,
          checklist: { items },
        },
      });
      setTitle('');
      setIndustryCode('');
      setBudget('');
      setLaunchDate('');
      setGoals('');
      setNotice('تم حفظ خطة الإطلاق.');
    } catch {
      setNotice(errorMessage(mutation.error));
    }
  };

  const deletePlan = async (planId: string) => {
    try {
      await mutation.mutateAsync({ path: `/api/entrepreneur/plans/${planId}`, method: 'DELETE' });
    } catch {
      setNotice(errorMessage(mutation.error));
    }
  };

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <AppHeader active="entrepreneur" />
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={s.content}>
          <View style={s.headingRow}>
            <View style={s.headingCopy}>
              <Text style={s.kicker}>Entrepreneur center</Text>
              <Text style={s.pageTitle}>مركز ريادة الأعمال</Text>
              <Text style={s.pageSubtitle}>حوّل فكرتك إلى خطة تصنيع: موارد إرشادية، خطة إطلاق، وتقدير ميزانية أولية.</Text>
            </View>
          </View>

          <View style={s.grid}>
            <View style={s.gridWide}>
              <View style={s.mainColumn}>
                <View style={s.panel}>
                  <Text style={s.panelTitle}>خطط الإطلاق</Text>
                  <ApiFeedback
                    loading={plansQuery.isLoading}
                    error={plansQuery.error ?? mutation.error}
                    empty={!plansQuery.isLoading && plans.length === 0}
                    emptyTitle="لا توجد خطط بعد"
                    emptyBody="أنشئ خطتك الأولى عبر النموذج أدناه."
                    onRetry={() => { void plansQuery.refetch(); }}
                  />
                  <View style={s.list}>
                    {plans.map((plan, index) => {
                      const items = Array.isArray(plan.checklist?.items) ? plan.checklist.items.map(String) : [];
                      return (
                        <Stagger key={plan.id} index={index} baseDelay={60} step={25} translateY={6}>
                          <View style={s.card}>
                            <View style={s.cardHeader}>
                              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                <Text style={s.cardTitle}>{plan.title}</Text>
                                <Text style={s.meta}>
                                  {plan.industryCode ?? 'قطاع غير محدد'} · إطلاق {plan.targetLaunchDate ? formatDate(plan.targetLaunchDate) : 'غير محدد'}
                                </Text>
                              </View>
                              <Text style={{ color: '#1E4E8C', fontSize: 10, fontWeight: '800' }}>
                                {plan.estimatedBudgetCents ? formatMoney(plan.estimatedBudgetCents, 'SAR') : 'بدون ميزانية'}
                              </Text>
                            </View>
                            {items.length > 0 ? (
                              <Text style={s.body}>{items.map((item, itemIndex) => `${itemIndex + 1}. ${item}`).join('\n')}</Text>
                            ) : null}
                            <View style={s.buttonRow}>
                              <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#FBECE2' }]} onPress={() => { void deletePlan(plan.id); }}>
                                <Text style={[s.buttonText, { color: '#8A4A29' }]}>حذف</Text>
                              </MotionPressable>
                            </View>
                          </View>
                        </Stagger>
                      );
                    })}
                  </View>
                </View>

                <View style={[s.panel, { marginTop: 16 }]}>
                  <Text style={s.panelTitle}>أنشئ خطة إطلاق</Text>
                  <TextInput accessibilityLabel="عنوان الخطة" value={title} onChangeText={setTitle} placeholder="عنوان الخطة" placeholderTextColor="#8A948D" style={s.input} textAlign="right" />
                  <TextInput accessibilityLabel="رمز القطاع" value={industryCode} onChangeText={setIndustryCode} placeholder="رمز القطاع (مثال: home)" placeholderTextColor="#8A948D" style={s.input} textAlign="right" />
                  <TextInput accessibilityLabel="الميزانية بالريال" value={budget} onChangeText={setBudget} placeholder="الميزانية التقديرية بالريال" placeholderTextColor="#8A948D" style={s.input} textAlign="right" keyboardType="numeric" />
                  <TextInput accessibilityLabel="تاريخ الإطلاق" value={launchDate} onChangeText={setLaunchDate} placeholder="تاريخ الإطلاق (YYYY-MM-DD)" placeholderTextColor="#8A948D" style={s.input} textAlign="right" />
                  <TextInput accessibilityLabel="أهداف الخطة" value={goals} onChangeText={setGoals} placeholder="خطوات التنفيذ، كل خطوة في سطر" placeholderTextColor="#8A948D" style={[s.input, s.inputMultiline]} textAlign="right" multiline />
                  {notice ? <Text style={s.meta}>{notice}</Text> : null}
                  <View style={s.buttonRow}>
                    <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void createPlan(); }}>
                      <Text style={s.buttonText}>{mutation.isPending ? 'جارٍ الحفظ...' : 'حفظ الخطة'}</Text>
                    </MotionPressable>
                  </View>
                </View>
              </View>

              <View style={s.sideColumn}>
                <View style={s.panel}>
                  <Text style={s.panelTitle}>موارد إرشادية</Text>
                  <ApiFeedback
                    loading={resourcesQuery.isLoading}
                    error={resourcesQuery.error}
                    empty={!resourcesQuery.isLoading && resources.length === 0}
                    emptyTitle="لا توجد موارد منشورة"
                    emptyBody="سيتم عرض الأدلة الإرشادية هنا."
                    onRetry={() => { void resourcesQuery.refetch(); }}
                  />
                  <View style={s.list}>
                    {resources.map((resource) => (
                      <View key={resource.id} style={s.card}>
                        <Text style={s.cardTitle}>{resource.titleAr}</Text>
                        <Text style={s.meta}>{resource.category} · {resource.titleEn}</Text>
                        <Text style={s.body}>{resource.summaryAr}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}
