import { Image, type ImageSource } from 'expo-image';
import { SymbolView, type AndroidSymbol, type SFSymbol } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

import { C } from '@/constants/engram';

/**
 * Custom Bootstrap-style SVG icons (assets/icons). These take priority over the
 * symbol set below and are tinted with the requested color.
 */
const SVG_ICONS = {
  back: require('@/assets/icons/arrow-left-circle.svg'),
  undo: require('@/assets/icons/arrow-90deg-left.svg'),
  chevronLeft: require('@/assets/icons/chevron-left.svg'),
  book: require('@/assets/icons/book.svg'),
  alert: require('@/assets/icons/exclamation-circle.svg'),
  edit: require('@/assets/icons/pencil-square.svg'),
  people: require('@/assets/icons/people.svg'),
  person: require('@/assets/icons/person-circle.svg'),
  plus: require('@/assets/icons/plus-lg.svg'),
  close: require('@/assets/icons/x-circle.svg'),
} satisfies Record<string, ImageSource>;

/**
 * App icon set. Android/web render Material Symbols (bundled with expo-symbols),
 * iOS renders the closest SF Symbol. No extra icon dependency needed.
 */
const ICONS = {
  home: ['house', 'home'],
  list: ['list.bullet', 'format_list_bulleted'],
  chat: ['bubble.left', 'chat_bubble'],
  book: ['book.closed', 'menu_book'],
  bookOpen: ['book', 'auto_stories'],
  settings: ['gearshape', 'settings'],
  people: ['person.2', 'group'],
  person: ['person.fill', 'person'],
  doc: ['doc.text', 'description'],
  copy: ['square.on.square', 'content_copy'],
  plus: ['plus', 'add'],
  chevronRight: ['chevron.right', 'chevron_right'],
  chevronDown: ['chevron.down', 'expand_more'],
  back: ['arrow.left', 'arrow_back'],
  undo: ['arrow.uturn.left', 'undo'],
  chevronLeft: ['chevron.left', 'chevron_left'],
  shieldCheck: ['checkmark.shield', 'verified_user'],
  shield: ['shield', 'shield'],
  clock: ['clock', 'schedule'],
  lock: ['lock', 'lock'],
  search: ['magnifyingglass', 'search'],
  refresh: ['arrow.clockwise', 'refresh'],
  bolt: ['bolt.fill', 'bolt'],
  edit: ['pencil', 'edit'],
  check: ['checkmark', 'check'],
  checkCircle: ['checkmark.circle', 'check_circle'],
  close: ['xmark', 'close'],
  mail: ['envelope', 'mail'],
  translate: ['character.book.closed', 'translate'],
  alert: ['exclamationmark', 'priority_high'],
  logout: ['rectangle.portrait.and.arrow.right', 'logout'],
  download: ['arrow.down.to.line', 'download'],
  robot: ['face.smiling', 'smart_toy'],
  send: ['paperplane.fill', 'send'],
  balance: ['building.columns', 'account_balance'],
  brain: ['brain', 'psychology'],
  memory: ['memorychip', 'memory'],
  bookmark: ['bookmark', 'bookmark'],
  checkbox: ['checkmark.square', 'check_box'],
  checkboxEmpty: ['square', 'check_box_outline_blank'],
} as const satisfies Record<string, readonly [string, AndroidSymbol]>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 24,
  color = C.cyan,
  style,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
  style?: StyleProp<ViewStyle>;
}) {
  const svg = (SVG_ICONS as Partial<Record<IconName, ImageSource>>)[name];
  if (svg) {
    return (
      <Image
        source={svg}
        tintColor={color as string}
        contentFit="contain"
        style={[{ width: size, height: size }, style as object]}
      />
    );
  }
  const [ios, android] = ICONS[name];
  return (
    <SymbolView
      name={{ ios: ios as SFSymbol, android, web: android }}
      size={size}
      tintColor={color}
      style={style}
    />
  );
}
