import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, G, R, S } from '@/constants/engram';

import { Backdrop } from './backdrop';
import { Icon, type IconName } from './icon';

export { Icon, type IconName } from './icon';
export { Backdrop } from './backdrop';

/* ---------- navigation helpers ---------- */

export function go(href: Href) {
  router.push(href);
}

/** Return to the previous screen (Cancel / Save). For a button that names its destination, use BackButton. */
export function goBack(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

/* ---------- gradients ---------- */

/** View filled with a CSS gradient (React Native `backgroundImage`). */
export function Gradient({
  gradient = G.primary,
  style,
  children,
}: {
  gradient?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  return <View style={[{ backgroundColor: C.violet, backgroundImage: gradient }, style]}>{children}</View>;
}

/** Wraps children in a gradient border of the given width and radius. */
export function GradientBorder({
  gradient = G.cardBorder,
  width = 1.5,
  radius = R.lg,
  fill = C.card,
  style,
  innerStyle,
  children,
}: {
  gradient?: string;
  width?: number;
  radius?: number;
  fill?: string;
  style?: StyleProp<ViewStyle>;
  innerStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  return (
    <Gradient gradient={gradient} style={[{ borderRadius: radius, padding: width }, style]}>
      <View style={[{ borderRadius: radius - width, backgroundColor: fill }, innerStyle]}>{children}</View>
    </Gradient>
  );
}

/** Text whose letters are colored along a cyan → magenta ramp (gradient text without extra libraries). */
export function GradientText({
  text,
  from = [34, 211, 238],
  to = [214, 27, 240],
  style,
}: {
  text: string;
  from?: [number, number, number];
  to?: [number, number, number];
  style?: StyleProp<TextStyle>;
}) {
  const chars = [...text];
  const last = Math.max(chars.length - 1, 1);
  return (
    <Text style={style}>
      {chars.map((ch, i) => {
        const t = i / last;
        const c = from.map((f, k) => Math.round(f + (to[k] - f) * t));
        return (
          <Text key={i} style={{ color: `rgb(${c[0]},${c[1]},${c[2]})` }}>
            {ch}
          </Text>
        );
      })}
    </Text>
  );
}

/* ---------- branding / chrome ---------- */

const LOGO = require('@/assets/images/engram-logo.png');
const LOGO_RATIO = 533 / 353;

/** ENGRAM brain logo on a gradient tile (filled) or inside a gradient frame (outlined). */
export function Logo({ size = 40, variant = 'filled' }: { size?: number; variant?: 'filled' | 'outlined' }) {
  const mark = (scale: number) => (
    <Image
      source={LOGO}
      contentFit="contain"
      style={{ width: size * scale, height: (size * scale) / LOGO_RATIO }}
      accessibilityLabel="ENGRAM logo"
    />
  );
  if (variant === 'outlined') {
    return (
      <GradientBorder
        gradient={G.logoBorder}
        width={Math.max(3, size / 22)}
        radius={size * 0.24}
        fill="#000000"
        innerStyle={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {mark(0.8)}
      </GradientBorder>
    );
  }
  return (
    <Gradient
      gradient={G.logoFill}
      style={{ width: size, height: size, borderRadius: size * 0.24, alignItems: 'center', justifyContent: 'center' }}>
      {mark(0.82)}
    </Gradient>
  );
}

export function AppHeader({ showProfile = true }: { showProfile?: boolean }) {
  return (
    <View style={s.header}>
      <Logo size={34} />
      <GradientText text="E.N.G.R.A.M" style={s.brand} />
      {showProfile ? (
        <Pressable accessibilityLabel="Open profile" onPress={() => go('/profile')} style={s.profileBtn}>
          <Icon name="people" size={18} color={C.cyan} />
        </Pressable>
      ) : (
        <View style={{ width: 34 }} />
      )}
    </View>
  );
}

/* ---------- screen shells ---------- */

type ScreenProps = {
  title: string;
  subtitle?: string;
  back?: { label: string; href: Href };
  /** Element shown to the right of the title (e.g. a shortcut chip or avatar). */
  titleAside?: ReactNode;
  showProfile?: boolean;
  footer?: ReactNode;
  children: ReactNode;
};

export function Screen({ title, subtitle, back, titleAside, showProfile = true, footer, children }: ScreenProps) {
  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <Backdrop />
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <AppHeader showProfile={showProfile} />
          <View style={s.titleRow}>
            <View style={s.flex}>
              <Text style={s.title}>{title}</Text>
              {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
            </View>
            {titleAside}
          </View>
          {back ? <BackButton label={back.label} href={back.href} /> : null}
          {children}
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Always opens `href`, because the label names that screen (the previous screen may be another one). */
export function BackButton({ label, href }: { label: string; href: Href }) {
  return (
    <Pressable onPress={() => router.navigate(href)} style={({ pressed }) => [s.backRow, pressed && s.pressed]}>
      <Icon name="back" size={22} color={C.textMuted} />
      <Text style={s.backLabel}>{label}</Text>
    </Pressable>
  );
}

/** Login / Sign up / Welcome shell: no header, no tab bar, centered content. */
export function AuthScreen({ children, logoTop = false }: { children: ReactNode; logoTop?: boolean }) {
  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.bgDeep }]}>
      <Backdrop variant="auth" />
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={[s.authContent, logoTop && { justifyContent: 'flex-start', paddingTop: 32 }]}
          keyboardShouldPersistTaps="handled">
          <View style={s.authLogo}>
            <Logo size={84} variant="outlined" />
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------- inputs ---------- */

/** Pill input with a blue → purple gradient outline (login / sign up). */
export function AuthInput(props: TextInputProps) {
  return (
    <GradientBorder gradient={G.authBorder} width={3} radius={R.pill} fill={C.authInput}>
      <TextInput placeholderTextColor="#E8ECF8" style={s.authInput} {...props} />
    </GradientBorder>
  );
}

/** Large pill button used on auth screens (dark gradient fill + bright outline). */
export function AuthButton({
  label,
  onPress,
  disabled,
  right,
  variant = 'filled',
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  right?: ReactNode;
  variant?: 'filled' | 'outline';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [pressed && s.pressed, disabled && { opacity: 0.45 }]}>
      <GradientBorder
        gradient={G.authBorder}
        width={3}
        radius={R.pill}
        fill={variant === 'filled' ? 'transparent' : C.authInput}
        innerStyle={[s.authBtnInner, variant === 'filled' && { backgroundImage: G.auth }]}>
        <Text style={variant === 'filled' ? s.authBtnText : s.authBtnTextMono}>{label}</Text>
        {right}
      </GradientBorder>
    </Pressable>
  );
}

type TextBoxProps = TextInputProps & { label?: string; right?: ReactNode; containerStyle?: StyleProp<ViewStyle> };

export function TextBox({ label, multiline, style, right, containerStyle, ...rest }: TextBoxProps) {
  return (
    <View style={[s.field, containerStyle]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <View style={[s.inputWrap, multiline && s.inputMulti, rest.editable === false && s.inputDisabled]}>
        <TextInput
          placeholderTextColor={C.textMuted}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[s.input, multiline && { minHeight: 110 }, style]}
          {...rest}
        />
        {right}
      </View>
    </View>
  );
}

/** Read-only "select"-looking field (tappable). */
export function SelectField({
  label,
  value,
  placeholder,
  onPress,
  chevron = false,
  style,
}: {
  label?: string;
  value?: string;
  placeholder?: string;
  onPress?: () => void;
  chevron?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.field, style]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Pressable onPress={onPress} disabled={!onPress} style={[s.inputWrap, s.selectField]}>
        <Text style={[s.input, { paddingVertical: 0 }, !value && { color: C.textMuted }]}>{value || placeholder}</Text>
        {chevron ? <Icon name="chevronDown" size={20} color={C.textSoft} /> : null}
      </Pressable>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress?: () => void;
  href?: Href;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  icon?: IconName;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  /** Dims the button and ignores presses (e.g. while a request is running). */
  disabled?: boolean;
};

export function Button({ label, onPress, href, variant = 'primary', icon, size = 'lg', style, disabled = false }: ButtonProps) {
  const handle = () => {
    if (onPress) onPress();
    else if (href) go(href);
  };
  const pad = size === 'lg' ? s.btnLg : s.btnMd;
  const inner = (
    <>
      {icon ? <Icon name={icon} size={18} color="#FFFFFF" /> : null}
      <Text style={[s.btnText, size === 'md' && { fontSize: 14 }, variant === 'ghost' && { color: C.cyan }]}>{label}</Text>
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={handle}
      style={({ pressed }) => [pressed && s.pressed, disabled && { opacity: 0.5 }, style]}>
      {variant === 'primary' ? (
        <Gradient style={[s.btn, pad]}>{inner}</Gradient>
      ) : variant === 'outline' ? (
        <GradientBorder gradient={G.cyanToPurple} width={3} radius={R.pill} fill={C.bg} innerStyle={[s.btn, pad]}>
          {inner}
        </GradientBorder>
      ) : (
        <View style={[s.btn, pad, variant === 'secondary' ? s.btnSecondary : s.btnGhost]}>{inner}</View>
      )}
    </Pressable>
  );
}

/** Pill chips; the active chip gets the brand gradient. */
export function ChipGroup({
  options,
  value,
  onChange,
  equal = false,
  style,
}: {
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
  /** Make every chip the same width (one row). */
  equal?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.chips, equal && { flexWrap: 'nowrap' }, style]}>
      {options.map((o) => {
        const active = o === value;
        const chipStyle = [s.chip, equal && s.flex] as StyleProp<ViewStyle>;
        return (
          <Pressable key={o} onPress={() => onChange(o)} style={equal ? s.flex : undefined}>
            {active ? (
              <Gradient style={[chipStyle, { borderColor: 'transparent' }]}>
                <Text style={[s.chipText, s.chipTextActive]}>{o}</Text>
              </Gradient>
            ) : (
              <View style={chipStyle}>
                <Text style={s.chipText}>{o}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Two-option segmented control (Diary Entry | Letter). */
export function Segmented({
  options,
  value,
  onChange,
}: {
  options: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={s.segment}>
      {options.map((o) => {
        const active = o === value;
        return (
          <Pressable key={o} onPress={() => onChange(o)} style={s.flex}>
            {active ? (
              <Gradient style={s.segmentItem}>
                <Text style={[s.segmentText, { color: '#FFFFFF', fontWeight: '700' }]}>{o}</Text>
              </Gradient>
            ) : (
              <View style={s.segmentItem}>
                <Text style={s.segmentText}>{o}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: C.cardBorder, true: '#0B7BCB' }}
      thumbColor={value ? '#0B7BCB' : C.textMuted}
    />
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={s.checkRow}>
      <View style={[s.checkbox, checked && { backgroundColor: C.blue, borderColor: C.blue }]}>
        {checked ? <Icon name="check" size={18} color="#FFFFFF" /> : null}
      </View>
      <Text style={s.checkLabel}>{label}</Text>
    </Pressable>
  );
}

/* ---------- content blocks ---------- */

/** Small uppercase cyan label ("YOUR DIARY", "AUTHORIZED SCOPES"). */
export function Eyebrow({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.eyebrow, style]}>{children}</Text>;
}

/** Section heading row with optional link on the right ("Recent memories ... View all"). */
export function SectionHeader({
  children,
  action,
}: {
  children: string;
  action?: { label: string; href?: Href; onPress?: () => void };
}) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{children}</Text>
      {action ? (
        <Pressable onPress={() => (action.onPress ? action.onPress() : action.href ? go(action.href) : undefined)}>
          <Text style={s.link}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Card({
  children,
  style,
  highlight = false,
  tone = 'default',
  onPress,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Gradient (blue → purple) border, used for featured cards. */
  highlight?: boolean;
  tone?: 'default' | 'info' | 'danger' | 'cyan';
  onPress?: () => void;
}) {
  const body = highlight ? (
    <GradientBorder width={1.5} radius={R.lg} fill={C.card} innerStyle={[s.cardInner, style]}>
      {children}
    </GradientBorder>
  ) : (
    <View style={[s.card, toneStyle[tone], style]}>{children}</View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && s.pressed}>
      {body}
    </Pressable>
  );
}

export function CardTitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.cardTitle, style]}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.muted, style]}>{children}</Text>;
}

export function Body({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.body, style]}>{children}</Text>;
}

/** Round (or rounded-square) icon badge. */
export function IconBadge({
  name,
  size = 44,
  color = C.cyan,
  square = false,
  bg = '#14234A',
  border,
}: {
  name: IconName;
  size?: number;
  color?: string;
  square?: boolean;
  bg?: string;
  border?: string;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: square ? size * 0.28 : size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: border ? 1.5 : 0,
        borderColor: border,
      }}>
      <Icon name={name} size={size * 0.52} color={color} />
    </View>
  );
}

/** Card with icon badge, title, subtitle, optional chevron/meta. */
export function ListCard({
  icon,
  iconColor,
  title,
  subtitle,
  meta,
  link,
  href,
  onPress,
  chevron,
  style,
}: {
  icon?: IconName;
  iconColor?: string;
  title: string;
  subtitle?: string;
  meta?: string;
  link?: string;
  href?: Href;
  onPress?: () => void;
  chevron?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const tappable = Boolean(href || onPress);
  const handle = onPress ?? (href ? () => go(href) : undefined);
  return (
    <Pressable disabled={!tappable} onPress={handle} style={({ pressed }) => [s.card, s.rowCard, pressed && s.pressed, style]}>
      {icon ? <IconBadge name={icon} color={iconColor} border={C.violet} /> : null}
      <View style={s.flex}>
        <Text style={s.rowTitle}>{title}</Text>
        {subtitle ? <Text style={s.rowSub}>{subtitle}</Text> : null}
        {link ? <Text style={[s.linkSmall, { marginTop: 6 }]}>{link}</Text> : null}
      </View>
      {meta ? <Text style={s.rowSub}>{meta}</Text> : null}
      {chevron ?? tappable ? <Icon name="chevronRight" size={24} color={C.textSoft} /> : null}
    </Pressable>
  );
}

/** Plain row inside a card (settings-like lists). */
export function ListRow({
  icon,
  title,
  subtitle,
  right,
  href,
  onPress,
  divider = false,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  href?: Href;
  onPress?: () => void;
  divider?: boolean;
}) {
  const tappable = Boolean(href || onPress);
  const handle = onPress ?? (href ? () => go(href) : undefined);
  return (
    <Pressable
      disabled={!tappable}
      onPress={handle}
      style={({ pressed }) => [s.listRow, divider && s.divider, pressed && s.pressed]}>
      {icon ? <IconBadge name={icon} square size={42} bg="#14234A" /> : null}
      <View style={s.flex}>
        <Text style={s.rowTitle}>{title}</Text>
        {subtitle ? <Text style={s.rowSub}>{subtitle}</Text> : null}
      </View>
      {right ?? (tappable ? <Icon name="chevronRight" size={24} color={C.textMuted} /> : null)}
    </Pressable>
  );
}

export function MemoryCard({
  title,
  meta,
  preview,
  href,
  highlight = false,
}: {
  title: string;
  meta: string;
  preview: string;
  href?: Href;
  highlight?: boolean;
}) {
  return (
    <Pressable disabled={!href} onPress={() => (href ? go(href) : undefined)} style={({ pressed }) => pressed && s.pressed}>
      <View style={[s.card, { gap: 4 }, highlight && { borderColor: '#8A3FE0' }]}>
        <Text style={s.cardTitle}>{title}</Text>
        <Text style={s.muted}>{meta}</Text>
        <Text style={s.muted}>{preview}</Text>
        <Text style={s.tag}>Original preserved · Private</Text>
      </View>
    </Pressable>
  );
}

export function InfoRow({
  label,
  value,
  icon,
  valueStyle,
  divider = true,
  right,
}: {
  label: string;
  value?: string;
  icon?: IconName;
  valueStyle?: StyleProp<TextStyle>;
  divider?: boolean;
  right?: ReactNode;
}) {
  return (
    <View style={[s.infoRow, divider && s.divider]}>
      {icon ? <IconBadge name={icon} size={28} bg="#14234A" /> : null}
      <Text style={[s.infoLabel, s.flex]}>{label}</Text>
      {right ?? <Text style={[s.infoValue, valueStyle]}>{value}</Text>}
    </View>
  );
}

/** Small rounded status pill ("Verified", "Active", "Original diary entry"). */
export function Pill({ label, tone = 'green' }: { label: string; tone?: 'green' | 'cyan' }) {
  const t = tone === 'green' ? { bg: C.greenBg, fg: C.green } : { bg: '#12344A', fg: C.cyan };
  return (
    <View style={{ backgroundColor: t.bg, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 6, alignSelf: 'flex-start' }}>
      <Text style={{ color: t.fg, fontSize: 13 }}>{label}</Text>
    </View>
  );
}

/** Callout card: title + text, optional leading icon. */
export function Notice({
  title,
  children,
  icon,
  tone = 'default',
}: {
  title?: string;
  children: string;
  icon?: IconName;
  tone?: 'default' | 'info' | 'danger';
}) {
  return (
    <View style={[s.card, toneStyle[tone], s.rowCard, { alignItems: 'flex-start' }]}>
      {icon ? <Icon name={icon} size={26} color={C.cyan} /> : null}
      <View style={[s.flex, { gap: 4 }]}>
        {title ? <Text style={[s.rowTitle, { fontSize: 16 }]}>{title}</Text> : null}
        <Text style={s.rowSub}>{children}</Text>
      </View>
    </View>
  );
}

/** Centered footnote text under content. */
export function Footnote({ children, color = C.textMuted }: { children: string; color?: string }) {
  return <Text style={[s.footnote, { color }]}>{children}</Text>;
}

/** Red error card ("Unable to save entry"). */
export function ErrorCard({ title, message, centered = false }: { title: string; message: string; centered?: boolean }) {
  return (
    <View style={[s.errorCard, centered && { alignItems: 'center', paddingVertical: 36 }]}>
      {centered ? <Icon name="bolt" size={34} color={C.danger} /> : null}
      <Text style={[s.errorTitle, centered && { color: '#FFFFFF', textAlign: 'center', fontSize: 24 }]}>
        {centered ? title : `! ${title}`}
      </Text>
      <Text style={[s.errorText, centered && { textAlign: 'center', color: C.textMuted }]}>{message}</Text>
    </View>
  );
}

export function Avatar({ size = 64, ring = true }: { size?: number; ring?: boolean }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#1A2350',
        borderWidth: ring ? 2 : 0,
        borderColor: C.violet,
        alignItems: 'center',
        justifyContent: 'flex-end',
        overflow: 'hidden',
      }}>
      <View style={{ width: size * 0.36, height: size * 0.36, borderRadius: size, backgroundColor: '#C3B5FF', marginBottom: size * 0.04 }} />
      <View
        style={{
          width: size * 0.66,
          height: size * 0.3,
          borderTopLeftRadius: size,
          borderTopRightRadius: size,
          backgroundColor: '#8E5CF5',
        }}
      />
    </View>
  );
}

/** Gradient-ringed avatar (Settings profile card). */
export function RingAvatar({ size = 64 }: { size?: number }) {
  return (
    <GradientBorder gradient={G.primaryDiag} width={3} radius={size / 2} fill="#FFFFFF">
      <View style={{ width: size - 6, height: size - 6, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', borderRadius: size }}>
        <Gradient gradient={G.primaryDiag} style={{ width: size * 0.36, height: size * 0.36, borderRadius: size, marginBottom: size * 0.04 }} />
        <Gradient
          gradient={G.primaryDiag}
          style={{ width: size * 0.7, height: size * 0.32, borderTopLeftRadius: size, borderTopRightRadius: size }}
        />
      </View>
    </GradientBorder>
  );
}

const BOT_IMAGE = require('@/assets/images/engram-bot.png');

/** ENGRAM assistant avatar (robot mascot) shown in chat: head and chest inside a gradient ring. */
export function BotAvatar({ size = 48 }: { size?: number }) {
  const inner = size - 6;
  return (
    <Gradient
      gradient={G.primaryDiag}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: inner, height: inner, borderRadius: inner / 2, backgroundColor: '#1B2A6B', overflow: 'hidden' }}>
        {/* Source is 600x900 (2:3). Scale it so the head (top half of the image) fills the circle. */}
        <Image
          source={BOT_IMAGE}
          accessibilityLabel="ENGRAM assistant"
          contentFit="contain"
          style={{ position: 'absolute', width: inner * 1.08, height: inner * 1.62, left: -inner * 0.04, top: inner * 0.08 }}
        />
      </View>
    </Gradient>
  );
}

export function Spacer({ size = S.md }: { size?: number }) {
  return <View style={{ height: size }} />;
}

export function Row({ children, gap = S.md, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', gap }, style]}>{children}</View>;
}

/* ---------- modal sheet ---------- */

export function SheetModal({
  visible,
  onClose,
  children,
  style,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.overlay} onPress={onClose}>
        {/* Inner Pressable stops taps inside the sheet from closing it. */}
        <Pressable style={[s.sheet, style]} onPress={() => undefined}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function CloseButton({ onPress, color = C.magenta }: { onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityLabel="Close" onPress={onPress} style={[s.closeBtn, { backgroundColor: color }]}>
      <Icon name="close" size={20} color="#000000" />
    </Pressable>
  );
}

/* ---------- styles ---------- */

export const s = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: C.bg },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40, gap: S.md },
  authContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 32,
    gap: 14,
  },
  authLogo: { alignItems: 'center', marginBottom: 20 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  brand: { fontSize: 15, fontWeight: '900', letterSpacing: 0.5 },
  profileBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: C.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },

  titleRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, marginTop: S.md },
  title: { fontSize: 28, fontWeight: '800', color: C.text, letterSpacing: -0.3, flexShrink: 1 },
  subtitle: { fontSize: 15, color: C.textMuted, marginTop: 6 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    borderWidth: 1,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
    borderRadius: R.md,
    paddingVertical: 12,
    paddingHorizontal: S.md,
  },
  backLabel: { fontSize: 15, color: C.textMuted },

  authInput: { color: '#FFFFFF', fontSize: 17, paddingHorizontal: 22, paddingVertical: 10, minHeight: 44 },
  authBtnInner: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22 },
  authBtnText: { color: '#FFFFFF', fontSize: 20, fontWeight: '600' },
  authBtnTextMono: {
    color: '#8E97B5',
    fontSize: 15,
    letterSpacing: 1,
    fontFamily: Platform.select({ android: 'monospace', ios: 'Menlo', default: 'monospace' }),
  },

  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: '800', letterSpacing: 0.3, color: C.cyan, textTransform: 'uppercase' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.inputBorder,
    borderRadius: R.md,
    backgroundColor: C.input,
    paddingHorizontal: S.md,
    minHeight: 50,
  },
  inputMulti: { alignItems: 'flex-start', paddingVertical: 4 },
  inputDisabled: { backgroundColor: '#0A1029' },
  input: { flex: 1, fontSize: 16, color: C.text, paddingVertical: 12 },
  selectField: { justifyContent: 'space-between' },

  btn: { borderRadius: R.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  btnLg: { minHeight: 52, paddingHorizontal: S.lg },
  btnMd: { minHeight: 40, paddingHorizontal: S.md },
  btnSecondary: { backgroundColor: '#11193D', borderWidth: 1, borderColor: '#2A4B8A' },
  btnGhost: { backgroundColor: '#11234A', borderWidth: 1, borderColor: '#244A7A', borderRadius: R.pill },
  btnText: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  pressed: { opacity: 0.7 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  chip: {
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: R.pill,
    paddingVertical: 11,
    paddingHorizontal: 18,
    backgroundColor: '#111A3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 14, color: C.textSoft, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },

  segment: { flexDirection: 'row', borderWidth: 1, borderColor: C.cardBorder, borderRadius: R.md, backgroundColor: C.card, padding: 5 },
  segmentItem: { borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  segmentText: { color: C.textMuted, fontSize: 15 },

  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: C.blue,
    backgroundColor: '#0B1030',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkLabel: { flex: 1, color: C.textMuted, fontSize: 13 },

  eyebrow: { fontSize: 13, fontWeight: '800', letterSpacing: 0.4, color: C.cyan, textTransform: 'uppercase' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: S.sm },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: C.text },
  link: { fontSize: 14, color: C.cyan },
  linkSmall: { fontSize: 13, color: C.cyan },

  card: {
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: R.lg,
    padding: 18,
    gap: S.sm,
    backgroundColor: C.card,
  },
  cardInner: { padding: 18, gap: S.sm },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cardTitle: { fontSize: 19, fontWeight: '700', color: C.text },
  muted: { fontSize: 14, lineHeight: 20, color: C.textMuted },
  body: { fontSize: 15, lineHeight: 30, color: C.textSoft },
  tag: { fontSize: 13, fontWeight: '700', color: C.cyan, marginTop: 2 },

  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#25305A' },
  rowTitle: { fontSize: 17, fontWeight: '700', color: C.text },
  rowSub: { fontSize: 13, lineHeight: 19, color: C.textMuted, marginTop: 2 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  infoLabel: { fontSize: 15, color: C.textSoft },
  infoValue: { fontSize: 14, color: C.textMuted },

  footnote: { fontSize: 13, textAlign: 'center', marginTop: S.sm },

  errorCard: {
    borderWidth: 2,
    borderColor: C.danger,
    borderRadius: R.lg,
    backgroundColor: C.dangerBg,
    padding: 20,
    gap: 8,
  },
  errorTitle: { fontSize: 20, fontWeight: '700', color: C.dangerSoft },
  errorText: { fontSize: 15, lineHeight: 21, color: '#FFFFFF' },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: S.md },
  sheet: { backgroundColor: '#03051A', borderRadius: R.xl, padding: S.lg, gap: S.md, borderWidth: 1, borderColor: '#1C5A70' },
  closeBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});

const toneStyle = StyleSheet.create({
  default: {},
  info: { backgroundColor: '#0D1E3D', borderColor: '#1F7FD0' },
  danger: { borderColor: C.dangerBorder },
  cyan: { borderColor: '#1E7FA8' },
});
