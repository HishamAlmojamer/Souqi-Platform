import { useState } from 'react';
import { Text, TextInput, View } from '@/components/b2b/rn';

import { ApiFeedback } from './ApiFeedback';
import { MotionPressable } from './motion';
import { lifecycleStyles as s } from './lifecycleStyles';
import { formatDate, errorMessage, useApiMutation, useApiQuery } from '@/data/api';
import {
  formatReviewAverage,
  reviewTargetLabel,
  type ApiReviewsPayload,
  type ReviewTargetType,
} from '@/data/marketplace';
import { useAuth } from '@/state/AuthContext';

type ReviewsPanelProps = {
  targetType: ReviewTargetType;
  targetId: string;
};

export function ReviewsPanel({ targetType, targetId }: ReviewsPanelProps) {
  const { account } = useAuth();
  const query = useApiQuery<ApiReviewsPayload>(`/api/reviews/${targetType}/${targetId}`);
  const mutation = useApiMutation();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const reviews = query.data?.reviews ?? [];
  const summary = query.data?.summary;

  const submit = async () => {
    setNotice(null);
    try {
      await mutation.mutateAsync({
        path: '/api/reviews',
        method: 'POST',
        body: {
          targetType,
          targetId,
          rating,
          title: title.trim() || null,
          comment: comment.trim() || null,
        },
      });
      setComment('');
      setTitle('');
      setNotice('تم نشر تقييمك، شكرًا لمساعدتك الآخرين.');
    } catch {
      setNotice(errorMessage(mutation.error));
    }
  };

  const remove = async (reviewId: string) => {
    try {
      await mutation.mutateAsync({ path: `/api/reviews/${reviewId}`, method: 'DELETE' });
    } catch {
      setNotice(errorMessage(mutation.error));
    }
  };

  return (
    <View style={s.panel}>
      <Text style={s.panelTitle}>التقييمات والسمعة</Text>
      <Text style={s.panelSubtitle}>
        {formatReviewAverage(summary)} · {reviewTargetLabel(targetType)}
      </Text>

      <ApiFeedback
        loading={query.isLoading}
        error={query.error ?? mutation.error}
        empty={!query.isLoading && reviews.length === 0}
        emptyTitle="لا توجد تقييمات بعد"
        emptyBody="كن أول من يشارك تجربته مع هذا العنصر."
        onRetry={() => { void query.refetch(); }}
      />

      <View style={s.list}>
        {reviews.map((review) => (
          <View key={review.id} style={s.card}>
            <View style={s.cardHeader}>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={s.cardTitle}>{review.title || review.reviewer.companyName || review.reviewer.fullName}</Text>
                <Text style={s.meta}>
                  {review.reviewer.companyName} · {formatDate(review.createdAt)}
                  {review.verifiedPurchase ? ' · شراء موثّق' : ''}
                </Text>
              </View>
              <Text style={{ color: '#B08A32', fontSize: 13, fontWeight: '900' }}>{'★'.repeat(review.rating)}</Text>
            </View>
            {review.comment ? <Text style={s.body}>{review.comment}</Text> : null}
            {account?.id === review.reviewer.id ? (
              <View style={s.buttonRow}>
                <MotionPressable accessibilityRole="button" style={[s.button, { backgroundColor: '#FBECE2' }]} onPress={() => { void remove(review.id); }}>
                  <Text style={[s.buttonText, { color: '#8A4A29' }]}>حذف تقييمي</Text>
                </MotionPressable>
              </View>
            ) : null}
          </View>
        ))}
      </View>

      <Text style={[s.label, { marginTop: 20 }]}>أضف تقييمك</Text>
      <View style={s.chipRow}>
        {[1, 2, 3, 4, 5].map((value) => (
          <MotionPressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={`تقييم ${value} من 5`}
            accessibilityState={{ selected: rating === value }}
            onPress={() => setRating(value)}
            style={[s.chip, rating === value && s.chipActive]}
          >
            <Text style={[s.chipText, rating === value && s.chipTextActive]}>{value} ★</Text>
          </MotionPressable>
        ))}
      </View>
      <TextInput
        accessibilityLabel="عنوان التقييم"
        value={title}
        onChangeText={setTitle}
        placeholder="عنوان قصير (اختياري)"
        placeholderTextColor="#8A948D"
        style={s.input}
        textAlign="right"
      />
      <TextInput
        accessibilityLabel="نص التقييم"
        value={comment}
        onChangeText={setComment}
        placeholder="شارك تجربتك في الجودة والتعامل والتسليم"
        placeholderTextColor="#8A948D"
        style={[s.input, s.inputMultiline]}
        textAlign="right"
        multiline
      />
      {notice ? <Text style={s.meta}>{notice}</Text> : null}
      <View style={s.buttonRow}>
        <MotionPressable accessibilityRole="button" style={s.button} onPress={() => { void submit(); }}>
          <Text style={s.buttonText}>{mutation.isPending ? 'جارٍ النشر...' : 'نشر التقييم'}</Text>
        </MotionPressable>
      </View>
    </View>
  );
}
