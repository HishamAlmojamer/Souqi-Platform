import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { translateString } from '@/i18n/translate';
import { setFormatLanguage } from '@/i18n/locale';

export type AppLanguage = 'ar' | 'en' | 'zh' | 'fr';

type Dict = Record<string, string>;

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  t: (key: string, fallback?: string) => string;
  tr: (arabic: string) => string;
  dir: 'rtl' | 'ltr';
  isRTL: boolean;
  languageLabel: (lang: AppLanguage) => string;
};

const STORAGE_KEY = 'souqi.language.v1';

function isAppLanguage(value: unknown): value is AppLanguage {
  return value === 'ar' || value === 'en' || value === 'zh' || value === 'fr';
}

function readWebLanguage(): AppLanguage | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isAppLanguage(saved) ? saved : null;
  } catch {
    return null;
  }
}

function writeWebLanguage(lang: AppLanguage) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore private-mode storage failures.
  }
}

const ar: Dict = {
  'brand.name': 'سوقي',
  'footer.rights': 'سوقي — منصة B2B للتصنيع',
  'footer.developer': 'تطوير المهندس هشام عبداللطيف المجمّر · للتواصل: 00967777529994',
  'landing.eyebrow': 'سوق تصنيع يربط المصانع بالمشترين',
  'landing.title1': 'من فكرة المنتج',
  'landing.title2': 'إلى مصنع يصنعها',
  'landing.desc':
    'سوقي منصة B2B للتصنيع تساعدك على تحويل فكرة منتجك إلى طلب تصنيع واضح، واستقبال عروض من مصانع مطابقة، ثم متابعة العينات والإنتاج حتى التسليم — في مكان واحد.',
  'landing.ctaPrimary': 'ابدأ التصنيع',
  'landing.ctaSecondary': 'لديك حساب؟ سجّل الدخول',
  'landing.footnote': 'مجاني للبدء · بدون بطاقة · عروض من مصانع موثقة',
  'landing.scrollHint': 'اكتشف المزيد',

  'nav.home': 'الرئيسية',
  'nav.dashboard': 'لوحتي',
  'nav.admin': 'الإدارة',
  'nav.rfqNew': 'طلب عروض جديد',
  'nav.orders': 'الطلبات',
  'nav.production': 'التنفيذ',
  'nav.suppliers': 'الموردون',
  'nav.supplierPortal': 'بوابة المورد',
  'nav.factories': 'المصانع',
  'nav.marketplace': 'السوق',
  'nav.entrepreneur': 'ريادة الأعمال',
  'nav.wholesale': 'سوق الجملة',
  'nav.privateLabel': 'العلامة الخاصة',
  'nav.business': 'أوامر الأعمال',
  'nav.finance': 'التمويل واللوجستيات',
  'nav.rewards': 'المكافآت',
  'nav.assistant': 'المساعد الذكي',
  'nav.notifications': 'الإشعارات',
  'nav.more': 'المزيد',
  'nav.menu': 'القائمة',
  'nav.close': 'إغلاق',
  'nav.login': 'تسجيل الدخول',
  'nav.logout': 'خروج',
  'nav.homeA11y': 'العودة إلى الرئيسية',
  'nav.unread': 'إشعارات غير مقروءة',

  'theme.menu': 'المظهر والإضاءة',
  'theme.hint': 'اختر الثيم والإضاءة المناسبة',
  'theme.light': 'نهاري',
  'theme.lightHint': 'أبيض واضح بلمسة تركوازية',
  'theme.dark': 'ليلي',
  'theme.darkHint': 'داكن مريح بنعناع هادئ',
  'theme.blackGold': 'أسود وذهبي',
  'theme.blackGoldHint': 'أسود أنيق بلمسة ذهبية',

  'feedback.loading': 'جارٍ تحميل البيانات...',
  'feedback.errorTitle': 'تعذر تحميل البيانات',
  'feedback.retry': 'إعادة المحاولة',
  'feedback.emptyTitle': 'لا توجد بيانات حالياً',
  'feedback.emptyBody': 'ستظهر البيانات هنا بعد إضافتها إلى المنصة.',

  'auth.loginTitle': 'مرحبًا بعودتك',
  'auth.loginSubtitle': 'سجّل الدخول لمتابعة طلبات التوريد والعروض والعينات.',
  'auth.loginAsideTitle': 'قرارات التوريد تبدأ من صورة واضحة.',
  'auth.loginAsideText': 'مساحة واحدة لمراجعة احتياجك، مقارنة عروض الموردين، ومتابعة مراحل التصنيع.',
  'auth.email': 'البريد الإلكتروني',
  'auth.workEmail': 'البريد الإلكتروني للعمل',
  'auth.password': 'كلمة المرور',
  'auth.passwordPlaceholder': 'أدخل كلمة المرور',
  'auth.passwordHint': '١٢ حرفًا على الأقل',
  'auth.emailInvalid': 'أدخل بريدًا إلكترونيًا صحيحًا.',
  'auth.passwordRequired': 'أدخل كلمة المرور.',
  'auth.passwordShort': 'يجب ألا تقل كلمة المرور عن ١٢ حرفًا.',
  'auth.loginSuccess': 'تم تسجيل الدخول بنجاح.',
  'auth.loginFailed': 'تعذر تسجيل الدخول.',
  'auth.show': 'إظهار',
  'auth.hide': 'إخفاء',
  'auth.showPassword': 'إظهار كلمة المرور',
  'auth.hidePassword': 'إخفاء كلمة المرور',
  'auth.loggingIn': 'جارٍ تسجيل الدخول...',
  'auth.noAccount': 'ليس لديك حساب؟',
  'auth.createAccount': 'أنشئ حسابًا جديدًا',
  'auth.registerTitle': 'أنشئ حسابك في سوقي',
  'auth.registerSubtitle': 'جهّز مساحة عمل شركتك لإدارة التوريد والتصنيع.',
  'auth.registerAsideTitle': 'ابدأ بملف واضح لشركتك.',
  'auth.registerAsideText': 'اختر نوع حسابك الآن. يمكن إضافة التحقق وإدارة الصلاحيات عند ربط المنصة بخدمة مصادقة فعلية.',
  'auth.fullName': 'الاسم الكامل',
  'auth.fullNamePlaceholder': 'الاسم',
  'auth.company': 'اسم المنشأة',
  'auth.companyPlaceholder': 'اسم الشركة',
  'auth.nameAndCompanyRequired': 'أدخل الاسم واسم المنشأة.',
  'auth.accountType': 'نوع الحساب',
  'auth.roleBuyer': 'مشتري / علامة تجارية',
  'auth.roleSupplier': 'مورد / مصنع',
  'auth.terms': 'أوافق على شروط الاستخدام وسياسة الخصوصية التجريبية.',
  'auth.termsRequired': 'وافق على الشروط للمتابعة.',
  'auth.registerSuccess': 'تم إنشاء الحساب وتسجيل الدخول.',
  'auth.registerFailed': 'تعذر إنشاء الحساب.',
  'auth.registering': 'جارٍ إنشاء الحساب…',
  'auth.register': 'إنشاء حساب',
  'auth.emailExistsLink': 'سجّل الدخول بدلاً من ذلك',
  'auth.haveAccount': 'لديك حساب بالفعل؟',
};

const en: Dict = {
  'brand.name': 'Souqi',
  'footer.rights': 'Souqi — B2B Manufacturing Platform',
  'footer.developer': 'Developed by Eng. Hisham Abdul Latif Al-Mujammar · Contact: 00967777529994',
  'landing.eyebrow': 'A manufacturing marketplace connecting factories and buyers',
  'landing.title1': 'From product idea',
  'landing.title2': 'to a factory that makes it',
  'landing.desc':
    'Souqi is a B2B manufacturing platform that helps you turn your product idea into a clear manufacturing request, receive quotes from matching factories, then track samples and production through delivery — in one place.',
  'landing.ctaPrimary': 'Start manufacturing',
  'landing.ctaSecondary': 'Have an account? Sign in',
  'landing.footnote': 'Free to start · No card required · Quotes from verified factories',
  'landing.scrollHint': 'Discover more',

  'nav.home': 'Home',
  'nav.dashboard': 'My dashboard',
  'nav.admin': 'Administration',
  'nav.rfqNew': 'New RFQ',
  'nav.orders': 'Orders',
  'nav.production': 'Production',
  'nav.suppliers': 'Suppliers',
  'nav.supplierPortal': 'Supplier portal',
  'nav.factories': 'Factories',
  'nav.marketplace': 'Marketplace',
  'nav.entrepreneur': 'Entrepreneurship',
  'nav.wholesale': 'Wholesale',
  'nav.privateLabel': 'Private label',
  'nav.business': 'Business orders',
  'nav.finance': 'Finance & logistics',
  'nav.rewards': 'Rewards',
  'nav.assistant': 'AI assistant',
  'nav.notifications': 'Notifications',
  'nav.more': 'More',
  'nav.menu': 'Menu',
  'nav.close': 'Close',
  'nav.login': 'Sign in',
  'nav.logout': 'Sign out',
  'nav.homeA11y': 'Back to home',
  'nav.unread': 'unread notifications',

  'theme.menu': 'Appearance & lighting',
  'theme.hint': 'Choose the theme and lighting',
  'theme.light': 'Light',
  'theme.lightHint': 'Clear white with teal accents',
  'theme.dark': 'Dark',
  'theme.darkHint': 'Calm dark with mint accents',
  'theme.blackGold': 'Black & gold',
  'theme.blackGoldHint': 'Elegant black with warm gold',

  'feedback.loading': 'Loading data...',
  'feedback.errorTitle': 'Could not load data',
  'feedback.retry': 'Retry',
  'feedback.emptyTitle': 'No data yet',
  'feedback.emptyBody': 'Data will appear here once it is added to the platform.',

  'auth.loginTitle': 'Welcome back',
  'auth.loginSubtitle': 'Sign in to follow your sourcing requests, quotes and samples.',
  'auth.loginAsideTitle': 'Sourcing decisions start with a clear picture.',
  'auth.loginAsideText': 'One place to review your needs, compare supplier quotes and track production milestones.',
  'auth.email': 'Email address',
  'auth.workEmail': 'Work email',
  'auth.password': 'Password',
  'auth.passwordPlaceholder': 'Enter your password',
  'auth.passwordHint': 'At least 12 characters',
  'auth.emailInvalid': 'Enter a valid email address.',
  'auth.passwordRequired': 'Enter your password.',
  'auth.passwordShort': 'Password must be at least 12 characters.',
  'auth.loginSuccess': 'Signed in successfully.',
  'auth.loginFailed': 'Could not sign in.',
  'auth.show': 'Show',
  'auth.hide': 'Hide',
  'auth.showPassword': 'Show password',
  'auth.hidePassword': 'Hide password',
  'auth.loggingIn': 'Signing in...',
  'auth.noAccount': "Don't have an account?",
  'auth.createAccount': 'Create a new account',
  'auth.registerTitle': 'Create your Souqi account',
  'auth.registerSubtitle': 'Set up your company workspace to manage sourcing and manufacturing.',
  'auth.registerAsideTitle': 'Start with a clear company profile.',
  'auth.registerAsideText': 'Choose your account type now. Verification and permission management can be added when a real auth service is connected.',
  'auth.fullName': 'Full name',
  'auth.fullNamePlaceholder': 'Name',
  'auth.company': 'Company name',
  'auth.companyPlaceholder': 'Company name',
  'auth.nameAndCompanyRequired': 'Enter your name and company name.',
  'auth.accountType': 'Account type',
  'auth.roleBuyer': 'Buyer / brand',
  'auth.roleSupplier': 'Supplier / factory',
  'auth.terms': 'I agree to the demo terms of use and privacy policy.',
  'auth.termsRequired': 'Accept the terms to continue.',
  'auth.registerSuccess': 'Account created and signed in.',
  'auth.registerFailed': 'Could not create the account.',
  'auth.registering': 'Creating account…',
  'auth.register': 'Create account',
  'auth.emailExistsLink': 'Sign in instead',
  'auth.haveAccount': 'Already have an account?',
};

const zh: Dict = {
  'brand.name': 'Souqi',
  'footer.rights': 'Souqi — B2B 制造平台',
  'footer.developer': '由工程师 Hisham Abdul Latif Al-Mujammar 开发 · 联系：00967777529994',
  'landing.eyebrow': '连接工厂与买家的制造交易平台',
  'landing.title1': '从产品创意',
  'landing.title2': '到实现量产的工厂',
  'landing.desc':
    'Souqi 是一个 B2B 制造平台，帮助您将产品创意转化为清晰的制造需求，获取匹配工厂的报价，并跟踪样品与生产直至交付——一站式完成。',
  'landing.ctaPrimary': '开始制造',
  'landing.ctaSecondary': '已有账号？登录',
  'landing.footnote': '免费开始 · 无需信用卡 · 认证工厂报价',
  'landing.scrollHint': '了解更多',

  'nav.home': '首页',
  'nav.dashboard': '我的仪表盘',
  'nav.admin': '管理',
  'nav.rfqNew': '新建询价',
  'nav.orders': '订单',
  'nav.production': '生产',
  'nav.suppliers': '供应商',
  'nav.supplierPortal': '供应商门户',
  'nav.factories': '工厂',
  'nav.marketplace': '市场',
  'nav.entrepreneur': '创业',
  'nav.wholesale': '批发',
  'nav.privateLabel': '自有品牌',
  'nav.business': '商务订单',
  'nav.finance': '财务与物流',
  'nav.rewards': '奖励',
  'nav.assistant': 'AI 助手',
  'nav.notifications': '通知',
  'nav.more': '更多',
  'nav.menu': '菜单',
  'nav.close': '关闭',
  'nav.login': '登录',
  'nav.logout': '退出',
  'nav.homeA11y': '返回首页',
  'nav.unread': '条未读通知',

  'theme.menu': '外观与亮度',
  'theme.hint': '选择主题和亮度',
  'theme.light': '日间',
  'theme.lightHint': '清爽白色配青绿色',
  'theme.dark': '夜间',
  'theme.darkHint': '柔和深色配薄荷绿',
  'theme.blackGold': '黑金',
  'theme.blackGoldHint': '优雅黑色配暖金色',

  'feedback.loading': '正在加载数据...',
  'feedback.errorTitle': '无法加载数据',
  'feedback.retry': '重试',
  'feedback.emptyTitle': '暂无数据',
  'feedback.emptyBody': '数据添加到平台后将显示在这里。',

  'auth.loginTitle': '欢迎回来',
  'auth.loginSubtitle': '登录以继续查看询盘、报价和样品。',
  'auth.loginAsideTitle': '清晰的视野是采购决策的起点。',
  'auth.loginAsideText': '在一个地方查看需求、比较供应商报价并跟踪生产进度。',
  'auth.email': '电子邮箱',
  'auth.workEmail': '工作邮箱',
  'auth.password': '密码',
  'auth.passwordPlaceholder': '请输入密码',
  'auth.passwordHint': '至少 12 个字符',
  'auth.emailInvalid': '请输入有效的电子邮箱。',
  'auth.passwordRequired': '请输入密码。',
  'auth.passwordShort': '密码至少需要 12 个字符。',
  'auth.loginSuccess': '登录成功。',
  'auth.loginFailed': '无法登录。',
  'auth.show': '显示',
  'auth.hide': '隐藏',
  'auth.showPassword': '显示密码',
  'auth.hidePassword': '隐藏密码',
  'auth.loggingIn': '正在登录...',
  'auth.noAccount': '还没有账号？',
  'auth.createAccount': '创建新账号',
  'auth.registerTitle': '创建您的 Souqi 账号',
  'auth.registerSubtitle': '设置公司工作空间以管理采购与生产。',
  'auth.registerAsideTitle': '先完善公司资料。',
  'auth.registerAsideText': '现在选择账号类型。接入真实认证服务后可添加验证与权限管理。',
  'auth.fullName': '姓名',
  'auth.fullNamePlaceholder': '姓名',
  'auth.company': '公司名称',
  'auth.companyPlaceholder': '公司名称',
  'auth.nameAndCompanyRequired': '请输入姓名和公司名称。',
  'auth.accountType': '账号类型',
  'auth.roleBuyer': '买家 / 品牌',
  'auth.roleSupplier': '供应商 / 工厂',
  'auth.terms': '我同意试用版使用条款和隐私政策。',
  'auth.termsRequired': '请先同意条款。',
  'auth.registerSuccess': '账号已创建并登录。',
  'auth.registerFailed': '无法创建账号。',
  'auth.registering': '正在创建账号…',
  'auth.register': '创建账号',
  'auth.emailExistsLink': '改为登录',
  'auth.haveAccount': '已有账号？',
};

const fr: Dict = {
  'brand.name': 'Souqi',
  'footer.rights': 'Souqi — Plateforme B2B de fabrication',
  'footer.developer': 'Développé par Ing. Hisham Abdul Latif Al-Mujammar · Contact : 00967777529994',
  'landing.eyebrow': 'Une place de marché manufacturière reliant usines et acheteurs',
  'landing.title1': "De l'idée produit",
  'landing.title2': "à l'usine qui la fabrique",
  'landing.desc':
    "Souqi est une plateforme B2B de fabrication qui vous aide à transformer votre idée produit en une demande claire, recevoir des devis d'usines adaptées, puis suivre les échantillons et la production jusqu'à la livraison — en un seul endroit.",
  'landing.ctaPrimary': 'Commencer la fabrication',
  'landing.ctaSecondary': 'Vous avez un compte ? Connectez-vous',
  'landing.footnote': "Gratuit pour commencer · Sans carte · Devis d'usines vérifiées",
  'landing.scrollHint': 'Découvrir plus',

  'nav.home': 'Accueil',
  'nav.dashboard': 'Mon tableau de bord',
  'nav.admin': 'Administration',
  'nav.rfqNew': 'Nouvelle demande de devis',
  'nav.orders': 'Commandes',
  'nav.production': 'Production',
  'nav.suppliers': 'Fournisseurs',
  'nav.supplierPortal': 'Espace fournisseur',
  'nav.factories': 'Usines',
  'nav.marketplace': 'Marché',
  'nav.entrepreneur': 'Entrepreneuriat',
  'nav.wholesale': 'Grossiste',
  'nav.privateLabel': 'Marque propre',
  'nav.business': 'Commandes professionnelles',
  'nav.finance': 'Finance et logistique',
  'nav.rewards': 'Récompenses',
  'nav.assistant': 'Assistant IA',
  'nav.notifications': 'Notifications',
  'nav.more': 'Plus',
  'nav.menu': 'Menu',
  'nav.close': 'Fermer',
  'nav.login': 'Se connecter',
  'nav.logout': 'Déconnexion',
  'nav.homeA11y': "Retour à l'accueil",
  'nav.unread': 'notifications non lues',

  'theme.menu': 'Apparence et éclairage',
  'theme.hint': 'Choisissez le thème et l’éclairage',
  'theme.light': 'Clair',
  'theme.lightHint': 'Blanc clair aux accents turquoise',
  'theme.dark': 'Sombre',
  'theme.darkHint': 'Sombre doux aux accents menthe',
  'theme.blackGold': 'Noir et or',
  'theme.blackGoldHint': 'Noir élégant et or chaleureux',

  'feedback.loading': 'Chargement des données...',
  'feedback.errorTitle': 'Impossible de charger les données',
  'feedback.retry': 'Réessayer',
  'feedback.emptyTitle': 'Aucune donnée',
  'feedback.emptyBody': 'Les données apparaîtront ici une fois ajoutées à la plateforme.',

  'auth.loginTitle': 'Bon retour',
  'auth.loginSubtitle': 'Connectez-vous pour suivre vos demandes, devis et échantillons.',
  'auth.loginAsideTitle': 'De bonnes décisions d’approvisionnement commencent par une vision claire.',
  'auth.loginAsideText': 'Un seul espace pour examiner vos besoins, comparer les devis et suivre la production.',
  'auth.email': 'Adresse e-mail',
  'auth.workEmail': 'E-mail professionnel',
  'auth.password': 'Mot de passe',
  'auth.passwordPlaceholder': 'Saisissez votre mot de passe',
  'auth.passwordHint': 'Au moins 12 caractères',
  'auth.emailInvalid': 'Saisissez une adresse e-mail valide.',
  'auth.passwordRequired': 'Saisissez votre mot de passe.',
  'auth.passwordShort': 'Le mot de passe doit contenir au moins 12 caractères.',
  'auth.loginSuccess': 'Connexion réussie.',
  'auth.loginFailed': 'Impossible de se connecter.',
  'auth.show': 'Afficher',
  'auth.hide': 'Masquer',
  'auth.showPassword': 'Afficher le mot de passe',
  'auth.hidePassword': 'Masquer le mot de passe',
  'auth.loggingIn': 'Connexion...',
  'auth.noAccount': 'Pas encore de compte ?',
  'auth.createAccount': 'Créer un nouveau compte',
  'auth.registerTitle': 'Créez votre compte Souqi',
  'auth.registerSubtitle': 'Préparez l’espace de votre entreprise pour gérer l’approvisionnement et la fabrication.',
  'auth.registerAsideTitle': 'Commencez avec un profil d’entreprise clair.',
  'auth.registerAsideText': 'Choisissez votre type de compte. La vérification et la gestion des droits pourront être ajoutées lors du raccordement à un service d’authentification réel.',
  'auth.fullName': 'Nom complet',
  'auth.fullNamePlaceholder': 'Nom',
  'auth.company': 'Nom de l’entreprise',
  'auth.companyPlaceholder': 'Nom de l’entreprise',
  'auth.nameAndCompanyRequired': 'Saisissez votre nom et le nom de l’entreprise.',
  'auth.accountType': 'Type de compte',
  'auth.roleBuyer': 'Acheteur / marque',
  'auth.roleSupplier': 'Fournisseur / usine',
  'auth.terms': 'J’accepte les conditions d’utilisation et la politique de confidentialité de démonstration.',
  'auth.termsRequired': 'Acceptez les conditions pour continuer.',
  'auth.registerSuccess': 'Compte créé et connexion effectuée.',
  'auth.registerFailed': 'Impossible de créer le compte.',
  'auth.registering': 'Création du compte…',
  'auth.register': 'Créer un compte',
  'auth.emailExistsLink': 'Se connecter à la place',
  'auth.haveAccount': 'Vous avez déjà un compte ?',
};

const dictionaries: Record<AppLanguage, Dict> = { ar, en, zh, fr };

const labels: Record<AppLanguage, string> = {
  ar: 'العربية',
  en: 'English',
  zh: '中文',
  fr: 'Français',
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => readWebLanguage() ?? 'ar');

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (mounted && isAppLanguage(saved)) setLanguageState(saved);
      } catch {
        // Keep the default language when storage is unavailable.
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = useCallback(async (lang: AppLanguage) => {
    setLanguageState(lang);
    writeWebLanguage(lang);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore persistence failures; the in-memory language still applies.
    }
  }, []);

  const dir: 'rtl' | 'ltr' = language === 'ar' ? 'rtl' : 'ltr';
  const isRTL = dir === 'rtl';

  // Keep locale-aware formatters (numbers, dates, currency) in sync before
  // children render, so a language change updates formatted values immediately.
  setFormatLanguage(language);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    document.body?.setAttribute('dir', dir);
    document.title = dictionaries[language]['footer.rights'] ?? 'Souqi';
  }, [language, dir]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key: string, fallback?: string) => dictionaries[language][key] ?? ar[key] ?? fallback ?? key,
      tr: (arabic: string) => translateString(arabic, language),
      dir,
      isRTL,
      languageLabel: (lang: AppLanguage) => labels[lang],
    }),
    [language, dir, isRTL, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
