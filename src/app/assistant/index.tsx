import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { FeedbackBanner, MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { formatDate, formatMoney, useApiMutation, useApiQuery } from '@/data/api';
import {
  citationTypeLabels,
  factoryVerificationMeta,
  type AiChatPayload,
  type AiConversationList,
  type AiConversationPayload,
  type AiSearchPayload,
  type AiStatusPayload,
  type FactoryRecommendationPayload,
} from '@/data/ai';
import { useAuth } from '@/state/AuthContext';

import { useTheme } from '@/state/ThemeContext';

type Mode = 'assistant' | 'search';

const quickPrompts = [
  'أبحث عن مصنع تعبئة في السعودية',
  'ما هي طلبات عروض السعر النشطة لدي؟',
  'اقترح موردين يدعمون العلامة الخاصة',
];

export default function AssistantScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const { activeOrganization } = useAuth();
  const { gutter } = useResponsive();
  const scrollRef = useRef<ScrollView>(null);
  const [mode, setMode] = useState<Mode>('assistant');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [privateLabel, setPrivateLabel] = useState(false);
  const [searchResults, setSearchResults] = useState<AiSearchPayload | null>(null);

  const statusQuery = useApiQuery<AiStatusPayload>('/api/ai/status');
  const conversationsQuery = useApiQuery<AiConversationList>('/api/ai/conversations');
  const conversationQuery = useApiQuery<AiConversationPayload>(
    selectedId ? `/api/ai/conversations/${selectedId}` : null,
  );
  const createConversation = useApiMutation<AiConversationPayload>();
  const sendMessage = useApiMutation<AiChatPayload>();
  const searchMutation = useApiMutation<AiSearchPayload>();

  const country = countryCode.trim().toUpperCase();
  const recommendationParams = new URLSearchParams({ limit: '5' });
  if (country.length === 2) recommendationParams.set('countryCode', country);
  if (privateLabel) recommendationParams.set('privateLabel', 'true');
  const recommendationQuery = useApiQuery<FactoryRecommendationPayload>(
    `/api/ai/recommendations/factories?${recommendationParams.toString()}`,
  );

  const conversations = conversationsQuery.data?.conversations ?? [];
  const conversation = conversationQuery.data?.conversation ?? null;
  const messages = useMemo(
    () => (conversation?.messages ?? []).filter((message) => message.role !== 'system'),
    [conversation?.messages],
  );
  const recommendations = recommendationQuery.data?.recommendations ?? [];
  const status = statusQuery.data;

  const send = async () => {
    const content = draft.trim();
    if (!content || sendMessage.isPending || createConversation.isPending) return;
    setError('');
    setDraft('');
    try {
      let conversationId = selectedId;
      if (!conversationId) {
        const created = await createConversation.mutateAsync({
          path: '/api/ai/conversations',
          body: { organizationId: activeOrganization?.id ?? null, locale: 'ar' },
        });
        conversationId = created.conversation.id;
        setSelectedId(conversationId);
      }
      await sendMessage.mutateAsync({
        path: `/api/ai/conversations/${conversationId}/messages`,
        body: { content, locale: 'ar' },
      });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إرسال الرسالة.');
      setDraft(content);
    }
  };

  const runSearch = async () => {
    const query = searchQuery.trim();
    if (query.length < 2 || searchMutation.isPending) return;
    setError('');
    try {
      const results = await searchMutation.mutateAsync({
        path: '/api/ai/search',
        body: { query, limit: 8 },
      });
      setSearchResults(results);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تنفيذ البحث.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="assistant" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.page, { paddingHorizontal: gutter }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ScreenEntrance style={styles.content}>
            <View style={styles.headingCopy}>
              <Text style={styles.kicker}>Souqi Intelligence</Text>
              <Text style={styles.pageTitle}>المساعد الذكي والبحث الذكي</Text>
              <Text style={styles.pageSubtitle}>
                مساعد مصادر يعمل على بيانات المنصة المصرح لك بها، مع بحث فوري عن المنتجات والمصانع والموردين وترشيحات مبنية على القدرات والتحقق.
              </Text>
            </View>

            <View style={styles.tabs}>
              <MotionPressable accessibilityRole="button" onPress={() => setMode('assistant')} style={[styles.tab, mode === 'assistant' && styles.tabActive]}>
                <Text style={[styles.tabText, mode === 'assistant' && styles.tabTextActive]}>المساعد</Text>
              </MotionPressable>
              <MotionPressable accessibilityRole="button" onPress={() => setMode('search')} style={[styles.tab, mode === 'search' && styles.tabActive]}>
                <Text style={[styles.tabText, mode === 'search' && styles.tabTextActive]}>البحث والترشيحات</Text>
              </MotionPressable>
            </View>

            <View style={styles.statusRow}>
              <StatusPill
                label={status?.configured ? `Gemini · ${status.model}` : 'وضع استخراجي آمن'}
                tone={status?.configured ? 'green' : 'amber'}
                small
              />
              {activeOrganization ? <Text style={styles.statusMeta}>النطاق: {activeOrganization.displayName}</Text> : null}
            </View>

            {error ? <FeedbackBanner text={error} tone="error" /> : null}

            {mode === 'assistant' ? (
              <View style={styles.chatLayout}>
                <View style={styles.conversationPanel}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.panelTitle}>المحادثات</Text>
                    <MotionPressable accessibilityRole="button" onPress={() => { setSelectedId(null); setError(''); }} style={styles.smallButton}>
                      <Text style={styles.smallButtonText}>محادثة جديدة</Text>
                    </MotionPressable>
                  </View>
                  {conversations.length ? conversations.map((item) => (
                    <MotionPressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => setSelectedId(item.id)}
                      style={[styles.conversationItem, selectedId === item.id && styles.conversationItemActive]}
                    >
                      <Text style={styles.conversationTitle} numberOfLines={1}>{item.title || 'محادثة بدون عنوان'}</Text>
                      <Text style={styles.meta}>{formatDate(item.updatedAt)} · {item._count?.messages ?? item.messages?.length ?? 0} رسالة</Text>
                    </MotionPressable>
                  )) : <Text style={styles.empty}>لا توجد محادثات بعد. ابدأ بسؤال أو اختر اقتراحاً سريعاً.</Text>}
                </View>

                <View style={styles.chatPanel}>
                  <View style={styles.chatHeader}>
                    <Text style={styles.panelTitle}>{conversation?.title || 'محادثة جديدة'}</Text>
                    <Text style={styles.meta}>{status?.provider ?? 'platform'}</Text>
                  </View>
                  <View style={styles.messages}>
                    {messages.length ? messages.map((message) => {
                      const isUser = message.role === 'user';
                      return (
                        <View key={message.id} style={[styles.messageBubble, isUser ? styles.messageUser : styles.messageAssistant]}>
                          <Text style={[styles.messageText, isUser && styles.messageTextUser]}>{message.content}</Text>
                          {(message.citationsJson ?? []).length ? (
                            <View style={styles.citations}>
                              {(message.citationsJson ?? []).map((citation) => (
                                <MotionPressable
                                  key={`${message.id}-${citation.type}-${citation.id}`}
                                  accessibilityRole="button"
                                  onPress={() => router.navigate(citation.href as any)}
                                  style={styles.citation}
                                >
                                  <Text style={styles.citationType}>{citationTypeLabels[citation.type]}</Text>
                                  <Text style={styles.citationTitle} numberOfLines={1}>{citation.title}</Text>
                                </MotionPressable>
                              ))}
                            </View>
                          ) : null}
                          {!isUser && message.model ? <Text style={styles.messageMeta}>{message.model} · {message.outputTokens} tokens</Text> : null}
                        </View>
                      );
                    }) : (
                      <View style={styles.quickPrompts}>
                        <Text style={styles.empty}>اطلب من المساعد البحث عن موردين أو شرح حالة طلباتك. لن يخترع بيانات غير موجودة.</Text>
                        {quickPrompts.map((prompt) => (
                          <MotionPressable key={prompt} accessibilityRole="button" onPress={() => setDraft(prompt)} style={styles.quickPrompt}>
                            <Text style={styles.quickPromptText}>{prompt}</Text>
                          </MotionPressable>
                        ))}
                      </View>
                    )}
                    {sendMessage.isPending ? <Text style={styles.pending}>جارٍ توليد الرد من بيانات المنصة…</Text> : null}
                  </View>
                  <View style={styles.composer}>
                    <TextInput
                      value={draft}
                      onChangeText={setDraft}
                      placeholder="اسأل عن منتج، مصنع، مورد، طلب عرض سعر أو أمر شراء…"
                      placeholderTextColor={colors.textMuted}
                      multiline
                      style={styles.composerInput}
                    />
                    <MotionPressable
                      accessibilityRole="button"
                      onPress={() => void send()}
                      style={[styles.primaryButton, (!draft.trim() || sendMessage.isPending) && styles.primaryButtonDisabled]}
                    >
                      <Text style={styles.primaryButtonText}>{sendMessage.isPending ? '…' : 'إرسال'}</Text>
                    </MotionPressable>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.searchLayout}>
                <View style={styles.panel}>
                  <Text style={styles.panelTitle}>بحث ذكي في المنصة</Text>
                  <View style={styles.searchRow}>
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      onSubmitEditing={() => void runSearch()}
                      placeholder="مثال: مصنع تعبئة بلاستيك الرياض"
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                    />
                    <TextInput
                      value={countryCode}
                      onChangeText={setCountryCode}
                      placeholder="الدولة (SA)"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="characters"
                      maxLength={2}
                      style={styles.countryInput}
                    />
                    <MotionPressable accessibilityRole="button" onPress={() => void runSearch()} style={styles.primaryButton}>
                      <Text style={styles.primaryButtonText}>{searchMutation.isPending ? '…' : 'بحث'}</Text>
                    </MotionPressable>
                  </View>
                  <MotionPressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: privateLabel }}
                    onPress={() => setPrivateLabel((current) => !current)}
                    style={[styles.filterChip, privateLabel && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, privateLabel && styles.filterChipTextActive]}>تدعم العلامة الخاصة فقط</Text>
                  </MotionPressable>
                  {searchResults ? (
                    <Text style={styles.meta}>
                      {searchResults.total} نتيجة عن «{searchResults.query}»
                    </Text>
                  ) : null}
                </View>

                {searchResults && searchResults.products.length ? (
                  <View style={styles.panel}>
                    <Text style={styles.panelTitle}>منتجات مطابقة</Text>
                    {searchResults.products.map((product) => (
                      <MotionPressable key={product.id} accessibilityRole="button" onPress={() => router.navigate(`/products/${product.id}` as any)} style={styles.resultRow}>
                        <View style={styles.resultCopy}>
                          <Text style={styles.itemTitle}>{product.title}</Text>
                          <Text style={styles.meta}>{product.category} · {product.supplierOrg?.displayName ?? 'مورد'} · {product.supplierOrg?.countryCode ?? ''}</Text>
                        </View>
                        <Text style={styles.itemAmount}>{formatMoney(product.priceCents ?? 0, product.currency)}</Text>
                      </MotionPressable>
                    ))}
                  </View>
                ) : null}

                {searchResults && searchResults.factories.length ? (
                  <View style={styles.panel}>
                    <Text style={styles.panelTitle}>مصانع مطابقة</Text>
                    {searchResults.factories.map((factory) => (
                      <MotionPressable key={factory.id} accessibilityRole="button" onPress={() => router.navigate(`/factories/${factory.slug}` as any)} style={styles.resultRow}>
                        <View style={styles.resultCopy}>
                          <Text style={styles.itemTitle}>{factory.name}</Text>
                          <Text style={styles.meta}>{factory.city ?? ''} · {factory.countryCode} · تقييم {factory.ratingAvg}</Text>
                        </View>
                        <StatusPill
                          label={factoryVerificationMeta[factory.verificationStatus]?.label ?? factory.verificationStatus}
                          tone={factoryVerificationMeta[factory.verificationStatus]?.tone ?? 'muted'}
                          small
                        />
                      </MotionPressable>
                    ))}
                  </View>
                ) : null}

                {searchResults && searchResults.suppliers.length ? (
                  <View style={styles.panel}>
                    <Text style={styles.panelTitle}>موردون مطابقون</Text>
                    {searchResults.suppliers.map((supplier) => (
                      <MotionPressable key={supplier.id} accessibilityRole="button" onPress={() => router.navigate(`/suppliers/${supplier.id}` as any)} style={styles.resultRow}>
                        <View style={styles.resultCopy}>
                          <Text style={styles.itemTitle}>{supplier.displayName}</Text>
                          <Text style={styles.meta}>{supplier.legalName ?? ''} · {supplier.countryCode} · {supplier.accountType}</Text>
                        </View>
                        <Text style={styles.badgeText}>فتح</Text>
                      </MotionPressable>
                    ))}
                  </View>
                ) : null}

                <View style={styles.panel}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.panelTitle}>مصانع مقترحة</Text>
                    <Text style={styles.meta}>ترتيب حسب التحقق والملاءمة</Text>
                  </View>
                  {recommendations.length ? recommendations.map(({ factory, score, reasons }) => (
                    <MotionPressable key={factory.id} accessibilityRole="button" onPress={() => router.navigate(`/factories/${factory.slug}` as any)} style={styles.recommendationCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.itemTitle}>{factory.name}</Text>
                        <Text style={styles.score}>{score}</Text>
                      </View>
                      <Text style={styles.meta}>{factory.city ?? ''} · {factory.countryCode} · تقييم {factory.ratingAvg}</Text>
                      <Text style={styles.meta}>{reasons.join(' · ') || 'ملاءمة عامة للسوق'}</Text>
                      <Text style={styles.citationTitle} numberOfLines={1}>{factory.organization?.displayName ?? ''}</Text>
                    </MotionPressable>
                  )) : <Text style={styles.empty}>لا توجد ترشيحات مطابقة للفلاتر الحالية.</Text>}
                </View>
              </View>
            )}
          </ScreenEntrance>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.surfaceAlt },
  flex: { flex: 1 },
  page: { paddingVertical: 28 },
  content: { ...containerStyle, gap: 16 },
  headingCopy: { alignItems: 'flex-end', gap: 4 },
  kicker: { color: colors.accentDark, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  pageTitle: { color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  pageSubtitle: { color: colors.textSoft, fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  tabs: { flexDirection: 'row-reverse', backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.line, padding: 4, gap: 4 },
  tab: { flex: 1, borderRadius: 9, paddingVertical: 10, alignItems: 'center' },
  tabActive: { backgroundColor: colors.accentDark },
  tabText: { color: colors.textSoft, fontSize: 13, fontWeight: '700', writingDirection: 'rtl' },
  tabTextActive: { color: colors.surface },
  statusRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  statusMeta: { color: colors.textMuted, fontSize: 12, writingDirection: 'rtl' },
  chatLayout: { gap: 14 },
  conversationPanel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 8 },
  conversationItem: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9, gap: 2 },
  conversationItemActive: { borderTopColor: colors.accentDark },
  conversationTitle: { color: colors.text, fontSize: 13, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  chatPanel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12 },
  chatHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  messages: { gap: 12, minHeight: 180 },
  messageBubble: { borderRadius: 14, padding: 12, gap: 6, maxWidth: '92%' },
  messageUser: { alignSelf: 'flex-end', backgroundColor: colors.accentDark },
  messageAssistant: { alignSelf: 'flex-start', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.line },
  messageText: { color: colors.text, fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  messageTextUser: { color: colors.surface },
  messageMeta: { color: colors.textMuted, fontSize: 10, textAlign: 'left' },
  citations: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  citation: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, maxWidth: 190 },
  citationType: { color: colors.accentDark, fontSize: 10, fontWeight: '700', writingDirection: 'rtl' },
  citationTitle: { color: colors.textSoft, fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  quickPrompts: { gap: 8 },
  quickPrompt: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.surfaceAlt },
  quickPromptText: { color: colors.text, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  composer: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  composerInput: { flex: 1, minHeight: 44, maxHeight: 110, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, textAlign: 'right', writingDirection: 'rtl', backgroundColor: colors.surfaceAlt },
  pending: { color: colors.accentDark, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  searchLayout: { gap: 14 },
  panel: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  panelTitle: { color: colors.text, fontSize: 15, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  searchRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  input: { flex: 1, minWidth: 220, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, textAlign: 'right', writingDirection: 'rtl', backgroundColor: colors.surfaceAlt },
  countryInput: { width: 96, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 10, color: colors.text, textAlign: 'center' },
  filterChip: { alignSelf: 'flex-end', borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  filterChipActive: { borderColor: colors.accentDark, backgroundColor: colors.accentSoft },
  filterChipText: { color: colors.textSoft, fontSize: 12, writingDirection: 'rtl' },
  filterChipTextActive: { color: colors.accentDark, fontWeight: '700' },
  resultRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  resultCopy: { flex: 1, minWidth: 180, gap: 2 },
  itemTitle: { color: colors.text, fontSize: 13, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  itemAmount: { color: colors.accentDark, fontSize: 13, fontWeight: '800', writingDirection: 'rtl' },
  badgeText: { color: colors.accentDark, fontSize: 11, fontWeight: '700', writingDirection: 'rtl' },
  recommendationCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 3 },
  score: { color: colors.surface, backgroundColor: colors.accentDark, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, fontSize: 11, fontWeight: '800' },
  rowBetween: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { color: colors.textMuted, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  empty: { color: colors.textMuted, fontSize: 12, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
  smallButton: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  smallButtonText: { color: colors.accentDark, fontSize: 11, fontWeight: '700', writingDirection: 'rtl' },
  primaryButton: { backgroundColor: colors.accentDark, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11, alignItems: 'center' },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { color: colors.surface, fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
});
}
