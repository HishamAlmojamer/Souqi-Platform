import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollView as ScrollViewRef,
} from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { MotionPressable, ScreenEntrance } from '@/components/b2b/motion';
import { radii, withAlpha } from '@/components/b2b/palette';
import { Text } from '@/components/b2b/Text';
import { containerStyle, useResponsive } from '@/components/b2b/responsive';
import { fonts } from '@/components/b2b/typography';
import {
  errorMessage,
  formatDate,
  useApiMutation,
  useApiQuery,
  type ApiSupportChat,
  type ApiSupportMessage,
} from '@/data/api';
import { useAuth } from '@/state/AuthContext';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

type ChatsPayload = { chats: ApiSupportChat[]; unreadCount: number };
type ConversationPayload = { chat: ApiSupportChat; messages: ApiSupportMessage[] };

export default function MessagesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { isDesktop } = useResponsive();
  const { t, isRTL } = useLanguage();
  const { account, isPlatformAdmin } = useAuth();
  const params = useLocalSearchParams<{ ticket?: string }>();
  const paramTicket = Array.isArray(params.ticket) ? params.ticket[0] : params.ticket;

  // undefined = follow URL/first chat, null = mobile list view, string = explicit selection
  const [overrideId, setOverrideId] = useState<string | null | undefined>(undefined);
  const [body, setBody] = useState('');
  const [internalNote, setInternalNote] = useState(false);
  const [formError, setFormError] = useState('');
  const autoCreateStarted = useRef(false);
  const readMarked = useRef<string | null>(null);
  const scrollRef = useRef<ScrollViewRef | null>(null);

  const { mutateAsync, isPending } = useApiMutation<unknown>();
  const chatsQuery = useApiQuery<ChatsPayload>('/api/support-chats', 10_000, 5_000);
  const chats = useMemo(() => chatsQuery.data?.chats ?? [], [chatsQuery.data?.chats]);
  const selectedId = overrideId === undefined ? (paramTicket ?? chats[0]?.id ?? null) : overrideId;
  const activeChat = chats.find((chat) => chat.id === selectedId) ?? null;

  useEffect(() => {
    if (isPlatformAdmin || chatsQuery.isLoading || chatsQuery.isError) return;
    if (chats.length > 0 || autoCreateStarted.current) return;
    autoCreateStarted.current = true;
    void mutateAsync({ path: '/api/support-chats', body: {} })
      .then((result) => {
        const created = (result as { chat?: ApiSupportChat } | undefined)?.chat;
        if (created?.id) setOverrideId(created.id);
      })
      .catch(() => {
        autoCreateStarted.current = false;
      });
  }, [chats.length, chatsQuery.isLoading, chatsQuery.isError, isPlatformAdmin, mutateAsync]);

  useEffect(() => {
    if (!selectedId || readMarked.current === selectedId) return;
    readMarked.current = selectedId;
    void mutateAsync({ path: `/api/support-chats/${selectedId}/read` }).catch(() => {
      readMarked.current = null;
    });
  }, [selectedId, mutateAsync]);

  const messagesQuery = useApiQuery<ConversationPayload>(
    selectedId ? `/api/support-chats/${selectedId}/messages` : null,
    3_000,
    4_000,
  );
  const messages = messagesQuery.data?.messages ?? [];

  const send = async () => {
    const trimmed = body.trim();
    if (!trimmed || !selectedId) return;
    setFormError('');
    try {
      await mutateAsync({
        path: `/api/support-chats/${selectedId}/messages`,
        body: {
          body: trimmed,
          ...(isPlatformAdmin && internalNote ? { internalNote: true } : {}),
        },
      });
      setBody('');
      await messagesQuery.refetch();
    } catch (error) {
      setFormError(errorMessage(error));
    }
  };

  const act = async (path: string, payload?: unknown) => {
    setFormError('');
    try {
      await mutateAsync({ path, body: payload ?? {} });
      await Promise.all([chatsQuery.refetch(), messagesQuery.refetch()]);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  };

  const statusLabel = (status: ApiSupportChat['status']) => t(`chat.status.${status}`);
  const senderLabel = (message: ApiSupportMessage) => {
    if (message.internalNote) return t('chat.internal');
    if (message.senderAccountId === account?.id) return t('chat.you');
    if (message.sender?.isPlatformAdmin) return t('chat.admin');
    return message.sender?.fullName ?? activeChat?.openedBy?.fullName ?? t('chat.you');
  };

  const showConversation = isDesktop || Boolean(selectedId);
  const showList = isDesktop || !selectedId;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <AppHeader active="messages" />
      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={styles.content}>
          <View style={[styles.headingRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={[styles.headingCopy, { alignItems: isRTL ? 'flex-end' : 'flex-start' }]}>
              <Text style={styles.kicker}>SAFEER · SUPPORT</Text>
              <Text style={styles.pageTitle}>{t('chat.title')}</Text>
              <Text style={styles.pageSubtitle}>{t('chat.subtitle')}</Text>
            </View>
            {isPlatformAdmin && activeChat ? (
              <View style={[styles.actionRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <MotionPressable
                  accessibilityRole="button"
                  style={styles.chip}
                  onPress={() => void act(`/api/support-chats/${activeChat.id}/assign`)}
                >
                  <Text style={styles.chipText}>{t('chat.assign')}</Text>
                </MotionPressable>
                <MotionPressable
                  accessibilityRole="button"
                  style={styles.chip}
                  onPress={() => void act(`/api/support-chats/${activeChat.id}/status`, { status: 'RESOLVED' })}
                >
                  <Text style={styles.chipText}>{t('chat.resolve')}</Text>
                </MotionPressable>
              </View>
            ) : null}
          </View>

          <ApiFeedback
            loading={chatsQuery.isLoading}
            error={chatsQuery.error}
            onRetry={() => void chatsQuery.refetch()}
          />

          {!chatsQuery.isLoading && !chatsQuery.error ? (
            <View style={[styles.workspace, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {showList ? (
                <View style={[styles.listPanel, isDesktop && styles.listPanelDesktop]}>
                  <View style={[styles.listHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Text style={styles.panelTitle}>{t('nav.messages')}</Text>
                    <Text style={styles.countBadge}>{chats.length}</Text>
                  </View>
                  {chats.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyText}>{t('chat.empty')}</Text>
                      <MotionPressable
                        accessibilityRole="button"
                        style={[styles.button, { marginTop: 12 }]}
                        onPress={() => void act('/api/support-chats', {})}
                        disabled={isPending}
                      >
                        <Text style={styles.buttonText}>{t('chat.new')}</Text>
                      </MotionPressable>
                    </View>
                  ) : (
                    chats.map((chat) => (
                      <MotionPressable
                        key={chat.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: chat.id === selectedId }}
                        onPress={() => {
                          setOverrideId(chat.id);
                          if (!isDesktop) setInternalNote(false);
                        }}
                        style={[styles.chatRow, chat.id === selectedId && styles.chatRowActive]}
                        pressedStyle={styles.rowPressed}
                      >
                        <View style={styles.chatRowTop}>
                          <Text style={styles.chatTitle} numberOfLines={1}>
                            {isPlatformAdmin
                              ? chat.openedBy?.fullName ?? t('chat.you')
                              : t('chat.admin')}
                          </Text>
                          {chat.unreadCount > 0 ? (
                            <View style={styles.unreadBadge}>
                              <Text style={styles.unreadText}>{chat.unreadCount}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.chatPreview} numberOfLines={2}>
                          {chat.lastMessage?.body ?? chat.subject}
                        </Text>
                        <View style={[styles.chatMeta, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Text style={styles.statusPill}>{statusLabel(chat.status)}</Text>
                          <Text style={styles.metaText}>{formatDate(chat.lastMessageAt)}</Text>
                        </View>
                      </MotionPressable>
                    ))
                  )}
                </View>
              ) : null}

              {showConversation ? (
                <View style={styles.conversationPanel}>
                  {!isDesktop && activeChat ? (
                    <MotionPressable
                      accessibilityRole="button"
                      style={styles.backButton}
                      onPress={() => setOverrideId(null)}
                    >
                      <Text style={styles.backButtonText}>{t('nav.close')} ✕</Text>
                    </MotionPressable>
                  ) : null}
                  <View style={[styles.conversationHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <View style={styles.headingCopy}>
                      <Text style={styles.panelTitle}>
                        {isPlatformAdmin && activeChat?.openedBy
                          ? activeChat.openedBy.fullName
                          : t('chat.admin')}
                      </Text>
                      {isPlatformAdmin && activeChat?.organization ? (
                        <Text style={styles.metaText}>{activeChat.organization.displayName}</Text>
                      ) : null}
                    </View>
                    {activeChat ? <Text style={styles.statusPill}>{statusLabel(activeChat.status)}</Text> : null}
                  </View>

                  <ApiFeedback
                    loading={messagesQuery.isLoading}
                    error={messagesQuery.error}
                    onRetry={() => void messagesQuery.refetch()}
                  />

                  <ScrollView
                    ref={scrollRef}
                    style={styles.messagesScroll}
                    contentContainerStyle={styles.messagesList}
                    onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
                  >
                    {messages.length === 0 ? (
                      <Text style={styles.emptyText}>{t('chat.noMessages')}</Text>
                    ) : null}
                    {messages.map((message) => {
                      const mine = message.senderAccountId === account?.id;
                      return (
                        <View
                          key={message.id}
                          style={[
                            styles.bubble,
                            mine ? styles.bubbleMine : styles.bubbleTheirs,
                            message.internalNote && styles.bubbleInternal,
                          ]}
                        >
                          <Text style={styles.senderName}>{senderLabel(message)}</Text>
                          <Text style={styles.messageText}>{message.body}</Text>
                          <Text style={styles.messageMeta}>{formatDate(message.createdAt)}</Text>
                        </View>
                      );
                    })}
                  </ScrollView>

                  {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

                  {isPlatformAdmin ? (
                    <MotionPressable
                      accessibilityRole="button"
                      onPress={() => setInternalNote((value) => !value)}
                      style={[styles.toggleRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}
                    >
                      <View style={[styles.checkbox, internalNote && styles.checkboxActive]} />
                      <Text style={styles.toggleText}>{t('chat.internal')}</Text>
                    </MotionPressable>
                  ) : null}

                  <View style={[styles.composer, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <TextInput
                      accessibilityLabel={t('chat.placeholder')}
                      value={body}
                      onChangeText={setBody}
                      placeholder={t('chat.placeholder')}
                      placeholderTextColor={colors.textMuted}
                      style={styles.input}
                      multiline
                      textAlign={isRTL ? 'right' : 'left'}
                    />
                    <MotionPressable
                      accessibilityRole="button"
                      onPress={() => void send()}
                      disabled={!body.trim() || isPending || !selectedId}
                      style={styles.button}
                      pressedStyle={styles.buttonPressed}
                    >
                      <Text style={styles.buttonText}>
                        {isPending ? t('chat.sending') : t('chat.send')}
                      </Text>
                    </MotionPressable>
                  </View>
                </View>
              ) : !isDesktop ? null : (
                <View style={styles.conversationPanel}>
                  <Text style={styles.emptyText}>{t('chat.select')}</Text>
                </View>
              )}
            </View>
          ) : null}
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.pageBg },
    page: { paddingBottom: 32 },
    content: { ...containerStyle, paddingTop: 28 },
    headingRow: { flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    headingCopy: { flex: 1, minWidth: 220 },
    kicker: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.4,
      writingDirection: 'rtl',
    },
    pageTitle: {
      color: colors.textHeading ?? colors.text,
      fontSize: 28,
      fontWeight: '900',
      marginTop: 8,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    pageSubtitle: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 6,
      textAlign: 'right',
      writingDirection: 'rtl',
    },
    actionRow: { flexWrap: 'wrap', gap: 8 },
    workspace: { gap: 16, marginTop: 22, alignItems: 'flex-start' },
    listPanel: {
      width: '100%',
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.lg,
      padding: 14,
      gap: 10,
    },
    listPanelDesktop: { width: 320, alignSelf: 'flex-start' },
    listHeader: { alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
    panelTitle: { color: colors.text, fontSize: 16, fontWeight: '800', writingDirection: 'rtl' },
    countBadge: {
      color: colors.accent,
      fontSize: 12,
      fontWeight: '800',
      backgroundColor: withAlpha(colors.accent, 0.12),
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: radii.pill,
    },
    chatRow: {
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.md,
      padding: 12,
      gap: 6,
      backgroundColor: colors.surface,
    },
    chatRowActive: {
      borderColor: colors.accent,
      backgroundColor: withAlpha(colors.accent, 0.08),
    },
    rowPressed: { opacity: 0.8 },
    chatRowTop: {
      flexDirection: 'row-reverse',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    chatTitle: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '800', writingDirection: 'rtl' },
    chatPreview: { color: colors.textMuted, fontSize: 11, writingDirection: 'rtl' },
    chatMeta: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    statusPill: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: '700',
      backgroundColor: withAlpha(colors.accent, 0.1),
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: radii.sm,
      writingDirection: 'rtl',
    },
    metaText: { color: colors.textMuted, fontSize: 10, writingDirection: 'rtl' },
    unreadBadge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    unreadText: { color: colors.accentContrast, fontSize: 11, fontWeight: '900' },
    conversationPanel: {
      flex: 1,
      minWidth: 260,
      backgroundColor: colors.cardBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: radii.lg,
      padding: 16,
      gap: 12,
    },
    conversationHeader: {
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.cardBorder,
    },
    messagesScroll: { maxHeight: 460, minHeight: 260 },
    messagesList: { gap: 10, paddingVertical: 8 },
    bubble: {
      maxWidth: '82%',
      borderRadius: radii.md,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 4,
    },
    bubbleMine: {
      alignSelf: 'flex-end',
      backgroundColor: withAlpha(colors.accent, 0.16),
      borderWidth: 1,
      borderColor: withAlpha(colors.accent, 0.32),
    },
    bubbleTheirs: {
      alignSelf: 'flex-start',
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    bubbleInternal: {
      backgroundColor: withAlpha(colors.warning, 0.12),
      borderColor: withAlpha(colors.warning, 0.35),
    },
    senderName: { color: colors.accent, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
    messageText: { color: colors.text, fontSize: 13, lineHeight: 20, writingDirection: 'rtl' },
    messageMeta: { color: colors.textMuted, fontSize: 10, writingDirection: 'rtl' },
    composer: { alignItems: 'flex-end', gap: 10 },
    input: {
      flex: 1,
      minHeight: 52,
      maxHeight: 120,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      borderRadius: radii.md,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: colors.text,
      fontSize: 13,
      fontFamily: fonts.regular,
    },
    button: {
      minHeight: 48,
      paddingHorizontal: 20,
      borderRadius: radii.md,
      backgroundColor: colors.buttonPrimaryBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonPressed: { opacity: 0.85 },
    buttonText: { color: colors.buttonPrimaryText, fontSize: 13, fontWeight: '800', writingDirection: 'rtl' },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: radii.sm,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.surface,
    },
    chipText: { color: colors.text, fontSize: 11, fontWeight: '700', writingDirection: 'rtl' },
    backButton: { alignSelf: 'flex-start', paddingVertical: 4 },
    backButtonText: { color: colors.accent, fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
    toggleRow: { alignItems: 'center', gap: 8 },
    checkbox: {
      width: 16,
      height: 16,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: colors.cardBorder,
    },
    checkboxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
    toggleText: { color: colors.textMuted, fontSize: 11, writingDirection: 'rtl' },
    emptyBox: { paddingVertical: 18, alignItems: 'center' },
    emptyText: { color: colors.textMuted, fontSize: 12, textAlign: 'center', writingDirection: 'rtl', paddingVertical: 20 },
    errorText: { color: colors.danger, fontSize: 12, writingDirection: 'rtl' },
  });
}
