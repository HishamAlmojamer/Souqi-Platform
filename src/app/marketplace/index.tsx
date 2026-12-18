import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from '@/components/b2b/rn';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiFeedback } from '@/components/b2b/ApiFeedback';
import { AppHeader } from '@/components/b2b/AppHeader';
import { StatusPill } from '@/components/b2b/StatusPill';
import { lifecycleStyles as s } from '@/components/b2b/lifecycleStyles';
import { MotionPressable, ScreenEntrance, Stagger } from '@/components/b2b/motion';
import { radii, spacing } from '@/components/b2b/palette';
import { formatDate, formatMoney, formatNumber, statusInfo, useApiQuery, PRODUCT_STATUS, type ApiProduct } from '@/data/api';
import { factoryCountryLabel, type ApiFactory } from '@/data/factories';
import { useTheme } from '@/state/ThemeContext';

import {
  formatIndex,
  formatPercent,
  type ApiMarketObservatoryEntry,
} from '@/data/marketplace';

type ProductsPayload = { products: ApiProduct[] };
type FactoriesPayload = { factories: ApiFactory[] };
type ObservatoryPayload = { entries: ApiMarketObservatoryEntry[] };
type Tab = 'products' | 'factories' | 'observatory';

const TABS: { key: Tab; label: string }[] = [
  { key: 'products', label: 'المنتجات' },
  { key: 'factories', label: 'المصانع' },
  { key: 'observatory', label: 'المرصد' },
];

export default function MarketplaceScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [tab, setTab] = useState<Tab>('products');
  const [search, setSearch] = useState('');
  const productsQuery = useApiQuery<ProductsPayload>('/api/products?pageSize=100');
  const factoriesQuery = useApiQuery<FactoriesPayload>('/api/factories?pageSize=100');
  const observatoryQuery = useApiQuery<ObservatoryPayload>('/api/market-observatory?limit=20');
  const products = useMemo(() => productsQuery.data?.products ?? [], [productsQuery.data?.products]);
  const factories = useMemo(() => factoriesQuery.data?.factories ?? [], [factoriesQuery.data?.factories]);
  const entries = observatoryQuery.data?.entries ?? [];
  const term = search.trim().toLocaleLowerCase();

  const visibleProducts = useMemo(
    () => products.filter((product) => !term || `${product.title} ${product.category} ${product.description}`.toLocaleLowerCase().includes(term)),
    [products, term],
  );
  const visibleFactories = useMemo(
    () => factories.filter((factory) => !term || `${factory.name} ${factory.nameEn ?? ''} ${factory.city ?? ''} ${factory.industries.join(' ')}`.toLocaleLowerCase().includes(term)),
    [factories, term],
  );
  const verifiedFactories = factories.filter((factory) => ['APPROVED', 'AUDITED_SUPPLIER'].includes(factory.verificationStatus)).length;
  const avgLeadTime = factories.filter((factory) => factory.leadTimeDays).reduce((sum, factory) => sum + (factory.leadTimeDays ?? 0), 0)
    / Math.max(1, factories.filter((factory) => factory.leadTimeDays).length);

  const activeQuery = tab === 'products' ? productsQuery : tab === 'factories' ? factoriesQuery : observatoryQuery;
  const emptyCount = tab === 'products' ? visibleProducts.length : tab === 'factories' ? visibleFactories.length : entries.length;

  return (
    <SafeAreaView style={s.safeArea} edges={['top']}>
      <AppHeader active="marketplace" />
      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <ScreenEntrance style={s.content}>
          <View style={s.headingRow}>
            <View style={s.headingCopy}>
              <Text style={s.kicker}>Industrial marketplace</Text>
              <Text style={s.pageTitle}>سوق التصنيع والتوريد</Text>
              <Text style={s.pageSubtitle}>اكتشف المنتجات القابلة للتصنيع، المصانع الموثقة، ومؤشرات السوق في مكان واحد.</Text>
            </View>
            <Link href="/factories/new" asChild>
              <MotionPressable accessibilityRole="link" style={s.returnButton}>
                <Text style={s.returnButtonText}>سجّل مصنعك ←</Text>
              </MotionPressable>
            </Link>
          </View>

          <View style={styles.statGrid}>
            <StatCard label="منتجات معروضة" value={formatNumber(products.length)} />
            <StatCard label="مصانع موثقة" value={formatNumber(verifiedFactories)} />
            <StatCard label="متوسط المهلة" value={Number.isFinite(avgLeadTime) && avgLeadTime > 0 ? `${Math.round(avgLeadTime)} يوم` : '—'} />
            <StatCard label="تقارير السوق" value={formatNumber(entries.length)} />
          </View>

          <View style={s.chipRow}>
            {TABS.map((item) => (
              <MotionPressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: tab === item.key }} onPress={() => setTab(item.key)} style={[s.chip, tab === item.key && s.chipActive]}>
                <Text style={[s.chipText, tab === item.key && s.chipTextActive]}>{item.label}</Text>
              </MotionPressable>
            ))}
            <Link href="/entrepreneur" asChild>
              <MotionPressable accessibilityRole="link" style={[s.chip, { backgroundColor: colors.goldLight }]}>
                <Text style={[s.chipText, { color: colors.goldDeep }]}>مركز ريادة الأعمال</Text>
              </MotionPressable>
            </Link>
          </View>

          <TextInput
            accessibilityLabel="البحث في السوق"
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث باسم المنتج أو المصنع أو المدينة"
            placeholderTextColor="#8A948D"
            style={s.input}
            textAlign="right"
          />

          <ApiFeedback
            loading={activeQuery.isLoading}
            error={activeQuery.error}
            empty={!activeQuery.isLoading && emptyCount === 0}
            emptyTitle="لا توجد نتائج مطابقة"
            emptyBody="جرّب تغيير كلمة البحث أو تصفح تبويبًا آخر."
            onRetry={() => { void activeQuery.refetch(); }}
          />

          {tab === 'products' ? (
            <View style={s.list}>
              {visibleProducts.map((product, index) => {
                const status = statusInfo(PRODUCT_STATUS, product.status);
                return (
                  <Stagger key={product.id} index={index} baseDelay={80} step={30} translateY={8}>
                    <View style={s.card}>
                      <View style={s.cardHeader}>
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                          <Text style={s.cardTitle}>{product.title}</Text>
                          <Text style={s.meta}>{product.category} · {product.supplierOrg?.displayName ?? 'مورد'}</Text>
                        </View>
                        <StatusPill label={status.label} tone={status.tone} small />
                      </View>
                      <Text style={s.body} numberOfLines={2}>{product.description}</Text>
                      <View style={s.detailRow}>
                        <Text style={s.detailLabel}>السعر التقديري</Text>
                        <Text style={s.detailValue}>{product.priceCents ? formatMoney(product.priceCents, product.currency) : 'عند الطلب'}</Text>
                      </View>
                      <View style={s.buttonRow}>
                        <Link href={`/products/${product.id}`} asChild>
                          <MotionPressable accessibilityRole="link" style={s.button}>
                            <Text style={s.buttonText}>تفاصيل المنتج</Text>
                          </MotionPressable>
                        </Link>
                      </View>
                    </View>
                  </Stagger>
                );
              })}
            </View>
          ) : null}

          {tab === 'factories' ? (
            <View style={s.list}>
              {visibleFactories.map((factory, index) => (
                <Stagger key={factory.id} index={index} baseDelay={80} step={30} translateY={8}>
                  <View style={s.card}>
                    <View style={s.cardHeader}>
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text style={s.cardTitle}>{factory.name}</Text>
                        <Text style={s.meta}>
                          {factoryCountryLabel(factory.countryCode)} · {factory.city ?? '—'} · {factory.industries.length > 0 ? factory.industries.slice(0, 3).join('، ') : 'تصنيع عام'}
                        </Text>
                      </View>
                      <StatusPill
                        label={['APPROVED', 'AUDITED_SUPPLIER'].includes(factory.verificationStatus) ? 'موثّق' : 'قيد التوثيق'}
                        tone={['APPROVED', 'AUDITED_SUPPLIER'].includes(factory.verificationStatus) ? 'green' : 'amber'}
                        small
                      />
                    </View>
                    {factory.description ? <Text style={s.body} numberOfLines={2}>{factory.description}</Text> : null}
                    <View style={s.detailRow}>
                      <Text style={s.detailLabel}>الحد الأدنى / المهلة</Text>
                      <Text style={s.detailValue}>{factory.minOrderQuantity ? formatNumber(factory.minOrderQuantity) : '—'} / {factory.leadTimeDays ? `${factory.leadTimeDays} يوم` : '—'}</Text>
                    </View>
                    <View style={s.detailRow}>
                      <Text style={s.detailLabel}>الخدمات</Text>
                      <Text style={s.detailValue}>{[factory.oemAvailable ? 'OEM' : null, factory.odmAvailable ? 'ODM' : null, factory.privateLabelSupported ? 'علامة خاصة' : null].filter(Boolean).join(' · ') || '—'}</Text>
                    </View>
                    <View style={s.buttonRow}>
                      <Link href={`/factories/${factory.id}`} asChild>
                        <MotionPressable accessibilityRole="link" style={s.button}>
                          <Text style={s.buttonText}>ملف المصنع</Text>
                        </MotionPressable>
                      </Link>
                    </View>
                  </View>
                </Stagger>
              ))}
            </View>
          ) : null}

          {tab === 'observatory' ? (
            <View style={s.list}>
              {entries.map((entry, index) => (
                <Stagger key={entry.id} index={index} baseDelay={80} step={30} translateY={8}>
                  <View style={s.card}>
                    <View style={s.cardHeader}>
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text style={s.cardTitle}>{entry.industryCode} · {entry.region}</Text>
                        <Text style={s.meta}>{entry.periodLabel} · {formatDate(entry.publishedAt)}</Text>
                      </View>
                      <StatusPill label={formatPercent(entry.demandChangePct)} tone={Number(entry.demandChangePct ?? 0) >= 0 ? 'green' : 'amber'} small />
                    </View>
                    <Text style={s.body}>{entry.summaryAr}</Text>
                    <View style={s.detailRow}><Text style={s.detailLabel}>مؤشر السعر</Text><Text style={s.detailValue}>{formatIndex(entry.priceIndex)}</Text></View>
                    <View style={s.detailRow}><Text style={s.detailLabel}>متوسط المهلة / الحد الأدنى</Text><Text style={s.detailValue}>{formatNumber(entry.avgLeadTimeDays ?? 0)} يوم / {formatNumber(entry.avgMoq ?? 0)}</Text></View>
                    {entry.sourceNote ? <Text style={s.meta}>المصدر: {entry.sourceNote}</Text> : null}
                  </View>
                </Stagger>
              ))}
            </View>
          ) : null}

          <View style={[s.panel, { marginTop: spacing.xl }]}>
            <Text style={s.panelTitle}>روابط السوق</Text>
            <View style={s.buttonRow}>
              <Link href="/products" asChild>
                <MotionPressable accessibilityRole="link" style={s.button}><Text style={s.buttonText}>كل المنتجات</Text></MotionPressable>
              </Link>
              <Link href="/factories" asChild>
                <MotionPressable accessibilityRole="link" style={[s.button, s.buttonDark]}><Text style={[s.buttonText, s.buttonTextLight]}>كل المصانع</Text></MotionPressable>
              </Link>
            </View>
          </View>
        </ScreenEntrance>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}


function makeStyles(colors: any) {
  return StyleSheet.create({
  statGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.xl },
  statCard: {
    flexGrow: 1,
    minWidth: 130,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: spacing.lg,
    alignItems: 'flex-end',
  },
  statValue: { color: colors.ink, fontSize: 20, fontWeight: '900', writingDirection: 'rtl' },
  statLabel: { color: colors.muted, fontSize: 10, marginTop: 4, textAlign: 'right', writingDirection: 'rtl' },
});
}
